export type StationCategory =
  | "cartagena_localidad"
  | "cliente_externo"
  | "cliente_interno"
  | "prueba_evaluacion";

export interface StationCategoryMeta {
  id: StationCategory;
  label: string;
  shortLabel: string;
  patternHint: string;
  description: string;
}

export const STATION_CATEGORY_META: Record<
  StationCategory,
  StationCategoryMeta
> = {
  cartagena_localidad: {
    id: "cartagena_localidad",
    label: "Cartagena de Indias — Localidad (EST-LX-MMYY-XXX)",
    shortLabel: "Cartagena (LX)",
    patternHint: "EST-LX-MMYY-XXX",
    description:
      "Estaciones de monitoreo ambiental en la ciudad de Cartagena por localidad (L1–L3), mes/año (MMYY) y consecutivo de estación (XXX).",
  },
  cliente_externo: {
    id: "cliente_externo",
    label: "Cliente Externo (EST-CEXXX-MMYY-XX)",
    shortLabel: "Cliente Externo (CE)",
    patternHint: "EST-CEXXX-MMYY-XX",
    description:
      "Estaciones asociadas a clientes externos (CE + consecutivo de cliente XXX), mes/año (MMYY) y consecutivo de estación (XX).",
  },
  cliente_interno: {
    id: "cliente_interno",
    label: "Cliente Interno (EST-CIXXX-MMYY-XX)",
    shortLabel: "Cliente Interno (CI)",
    patternHint: "EST-CIXXX-MMYY-XX",
    description:
      "Estaciones de monitoreo para áreas o dependencias internas (CI + consecutivo XXX), mes/año (MMYY) y consecutivo de estación (XX).",
  },
  prueba_evaluacion: {
    id: "prueba_evaluacion",
    label: "Ensayos Externos / Pruebas de Aptitud PICCAP (EST-PE-YY-XXX)",
    shortLabel: "Prueba Evaluación (PE)",
    patternHint: "EST-PE-YY-XXX",
    description:
      "Pruebas de evaluación externa de desempeño o aptitud tipo PICCAP (PE + año corto YY + consecutivo XXX al final).",
  },
};

export interface CartagenaLocalidadOption {
  number: number;
  code: string;
  name: string;
}

export const CARTAGENA_LOCALIDADES: CartagenaLocalidadOption[] = [
  { number: 1, code: "L1", name: "Localidad 1 — Histórica y del Caribe Norte" },
  { number: 2, code: "L2", name: "Localidad 2 — De la Virgen y Turística" },
  { number: 3, code: "L3", name: "Localidad 3 — Industrial y de la Bahía" },
];

export type StationCodeGenerationInput =
  | {
      category: "cartagena_localidad";
      localityNumber: number;
      stationConsecutive: number;
      date?: Date;
    }
  | {
      category: "cliente_externo";
      clientConsecutive: number;
      stationConsecutive: number;
      date?: Date;
    }
  | {
      category: "cliente_interno";
      clientConsecutive: number;
      stationConsecutive: number;
      date?: Date;
    }
  | {
      category: "prueba_evaluacion";
      testConsecutive: number;
      date?: Date;
    };

export function getMonthYearParts(date = new Date()): { mm: string; yy: string } {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return { mm, yy };
}

function pad2(n: number): string {
  const clamped = Math.max(1, Math.min(99, Math.floor(n)));
  return String(clamped).padStart(2, "0");
}

function pad3(n: number): string {
  const clamped = Math.max(1, Math.min(999, Math.floor(n)));
  return String(clamped).padStart(3, "0");
}

/**
 * Generates official station monitoring code following the 4 EPA Cartagena / Control-Lab patterns:
 * - Cartagena Localidad: EST-LX-MMYY-XXX
 * - Cliente Externo:     EST-CEXXX-MMYY-XX
 * - Cliente Interno:     EST-CIXXX-MMYY-XX
 * - Pruebas PICCAP/Eval: EST-PE-YY-XXX
 */
export function generateStationCode(input: StationCodeGenerationInput): string {
  const { mm, yy } = getMonthYearParts(input.date);

  switch (input.category) {
    case "cartagena_localidad": {
      const lx = `L${Math.max(1, Math.floor(input.localityNumber))}`;
      return `EST-${lx}-${mm}${yy}-${pad3(input.stationConsecutive)}`;
    }
    case "cliente_externo": {
      return `EST-CE${pad3(input.clientConsecutive)}-${mm}${yy}-${pad2(
        input.stationConsecutive
      )}`;
    }
    case "cliente_interno": {
      return `EST-CI${pad3(input.clientConsecutive)}-${mm}${yy}-${pad2(
        input.stationConsecutive
      )}`;
    }
    case "prueba_evaluacion": {
      return `EST-PE-${yy}-${pad3(input.testConsecutive)}`;
    }
  }
}

const REGEX_CARTAGENA = /^EST-L([1-9]\d*)-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;
const REGEX_CLIENTE_EXTERNO =
  /^EST-CE(?!000)\d{3}-(0[1-9]|1[0-2])\d{2}-(0[1-9]|[1-9]\d)$/;
const REGEX_CLIENTE_INTERNO =
  /^EST-CI(?!000)\d{3}-(0[1-9]|1[0-2])\d{2}-(0[1-9]|[1-9]\d)$/;
const REGEX_PRUEBA_EVAL = /^EST-PE-\d{2}-(?!000)\d{3}$/;

export function detectStationCategory(code: string): StationCategory | null {
  const normalized = (code || "").trim().toUpperCase();
  if (REGEX_CARTAGENA.test(normalized)) return "cartagena_localidad";
  if (REGEX_CLIENTE_EXTERNO.test(normalized)) return "cliente_externo";
  if (REGEX_CLIENTE_INTERNO.test(normalized)) return "cliente_interno";
  if (REGEX_PRUEBA_EVAL.test(normalized)) return "prueba_evaluacion";
  return null;
}

export function validateStationCode(code: string): boolean {
  return detectStationCategory(code) !== null;
}

export type NextStationConsecutiveInput =
  | {
      category: "cartagena_localidad";
      localityNumber: number;
      date?: Date;
    }
  | {
      category: "cliente_externo";
      clientConsecutive: number;
      date?: Date;
    }
  | {
      category: "cliente_interno";
      clientConsecutive: number;
      date?: Date;
    }
  | {
      category: "prueba_evaluacion";
      date?: Date;
    };

/**
 * Computes the next available station consecutive for the given category, client/locality, and period.
 */
export function getNextStationConsecutive(
  existingCodes: string[],
  input: NextStationConsecutiveInput
): number {
  const { mm, yy } = getMonthYearParts(input.date);
  let prefix = "";
  let maxAllowed = 999;

  switch (input.category) {
    case "cartagena_localidad": {
      const lx = `L${Math.max(1, Math.floor(input.localityNumber))}`;
      prefix = `EST-${lx}-${mm}${yy}-`;
      maxAllowed = 999;
      break;
    }
    case "cliente_externo": {
      prefix = `EST-CE${pad3(input.clientConsecutive)}-${mm}${yy}-`;
      maxAllowed = 99;
      break;
    }
    case "cliente_interno": {
      prefix = `EST-CI${pad3(input.clientConsecutive)}-${mm}${yy}-`;
      maxAllowed = 99;
      break;
    }
    case "prueba_evaluacion": {
      prefix = `EST-PE-${yy}-`;
      maxAllowed = 999;
      break;
    }
  }

  let maxSeq = 0;
  for (const raw of existingCodes) {
    const code = (raw || "").trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const seq = Number(code.slice(prefix.length));
    if (Number.isInteger(seq) && seq >= 1 && seq <= maxAllowed && seq > maxSeq) {
      maxSeq = seq;
    }
  }
  return maxSeq >= maxAllowed ? maxAllowed : maxSeq + 1;
}

/**
 * Derives an official Test Item Code (IE-...) from its Monitoring Station code:
 * - EST-LX-MMYY-XXX     -> IE-LX-MMYY-XXX     (MMYY = lab entry month/year, max 999/month, resets to 001)
 * - EST-CEXXX-MMYY-XX   -> IE-CEXXX-MMYY-XXX  (MMYY = lab entry month/year, max 999/month, resets to 001)
 * - EST-CIXXX-MMYY-XX   -> IE-CIXXX-MMYY-XXX  (MMYY = lab entry month/year, max 999/month, resets to 001)
 * - EST-PE-YY-XXX       -> IE-PE-YY-XXX-XX    (consecutive 01..99 per evaluation test)
 */
export function generateTestItemCode(
  stationCode: string,
  itemConsecutive?: number,
  entryDate?: Date
): string {
  const normalized = (stationCode || "").trim().toUpperCase();
  const category = detectStationCategory(normalized);
  if (!category) {
    throw new Error(
      `Código de estación inválido para derivar ítem de ensayo: ${stationCode}`
    );
  }
  const baseWithIe = normalized.replace(/^EST-/, "IE-");
  if (category === "prueba_evaluacion") {
    return `${baseWithIe}-${pad2(itemConsecutive ?? 1)}`;
  }

  const parts = baseWithIe.split("-");
  const prefixGroup = parts[1]; // LX | CEXXX | CIXXX
  const mmyy = entryDate
    ? `${getMonthYearParts(entryDate).mm}${getMonthYearParts(entryDate).yy}`
    : parts[2];
  const stationSeq = Number(parts[parts.length - 1]) || 1;
  const seq = itemConsecutive ?? stationSeq;
  return `IE-${prefixGroup}-${mmyy}-${pad3(seq)}`;
}

const REGEX_IE_CARTAGENA =
  /^IE-L([1-9]\d*)-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;
const REGEX_IE_CLIENTE_EXTERNO =
  /^IE-CE(?!000)\d{3}-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;
const REGEX_IE_CLIENTE_INTERNO =
  /^IE-CI(?!000)\d{3}-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;
const REGEX_IE_PRUEBA_EVAL =
  /^IE-PE-\d{2}-(?!000)\d{3}-(0[1-9]|[1-9]\d)$/;

export function detectTestItemCategory(code: string): StationCategory | null {
  const normalized = (code || "").trim().toUpperCase();
  if (REGEX_IE_CARTAGENA.test(normalized)) return "cartagena_localidad";
  if (REGEX_IE_CLIENTE_EXTERNO.test(normalized)) return "cliente_externo";
  if (REGEX_IE_CLIENTE_INTERNO.test(normalized)) return "cliente_interno";
  if (REGEX_IE_PRUEBA_EVAL.test(normalized)) return "prueba_evaluacion";
  return null;
}

export function validateTestItemCode(code: string): boolean {
  return detectTestItemCategory(code) !== null;
}

/**
 * Computes next monthly Test Item consecutive (1..999) for a station's group
 * in `entryDate`'s month/year (MMYY). Resets automatically to 1 when the month changes.
 */
export function getNextMonthlyTestItemSeq(
  existingItemCodes: string[],
  stationCode: string,
  entryDate = new Date()
): number {
  const normalized = (stationCode || "").trim().toUpperCase();
  const category = detectStationCategory(normalized);
  if (!category || category === "prueba_evaluacion") {
    return 1;
  }
  const { mm, yy } = getMonthYearParts(entryDate);
  const group = normalized.split("-")[1];
  const prefix = `IE-${group}-${mm}${yy}-`;
  let maxSeq = 0;
  for (const raw of existingItemCodes) {
    const code = (raw || "").trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const seqNum = Number(code.slice(prefix.length));
    if (
      Number.isInteger(seqNum) &&
      seqNum >= 1 &&
      seqNum <= 999 &&
      seqNum > maxSeq
    ) {
      maxSeq = seqNum;
    }
  }
  return maxSeq >= 999 ? 999 : maxSeq + 1;
}

/**
 * Computes next Test Item consecutive (01..99) for an evaluation test station (`EST-PE-YY-XXX`).
 */
export function getNextPeTestItemSeq(
  existingItemCodes: string[],
  stationCode: string
): number {
  const normalized = (stationCode || "").trim().toUpperCase();
  if (detectStationCategory(normalized) !== "prueba_evaluacion") {
    return 1;
  }
  const prefix = `${normalized.replace(/^EST-/, "IE-")}-`;
  let maxSeq = 0;
  for (const raw of existingItemCodes) {
    const code = (raw || "").trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const seqNum = Number(code.slice(prefix.length));
    if (
      Number.isInteger(seqNum) &&
      seqNum >= 1 &&
      seqNum <= 99 &&
      seqNum > maxSeq
    ) {
      maxSeq = seqNum;
    }
  }
  return maxSeq >= 99 ? 99 : maxSeq + 1;
}

/**
 * Generates Monitoring ID in format: MON-MMYY-XXX (001..999 per month)
 */
export function generateMonitoringId(
  consecutive: number,
  date = new Date()
): string {
  const { mm, yy } = getMonthYearParts(date);
  return `MON-${mm}${yy}-${pad3(consecutive)}`;
}

const REGEX_MONITORING_ID = /^MON-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;

export function validateMonitoringId(code: string): boolean {
  return REGEX_MONITORING_ID.test((code || "").trim().toUpperCase());
}

/**
 * Computes next monthly Monitoring consecutive (1..999) for `date`'s MMYY.
 */
export function getNextMonthlyMonitoringSeq(
  existingIds: string[],
  date = new Date()
): number {
  const { mm, yy } = getMonthYearParts(date);
  const prefix = `MON-${mm}${yy}-`;
  let maxSeq = 0;
  for (const raw of existingIds) {
    const code = (raw || "").trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const seqNum = Number(code.slice(prefix.length));
    if (
      Number.isInteger(seqNum) &&
      seqNum >= 1 &&
      seqNum <= 999 &&
      seqNum > maxSeq
    ) {
      maxSeq = seqNum;
    }
  }
  return maxSeq >= 999 ? 999 : maxSeq + 1;
}

export type CalibrationAssetCategory = "EQ" | "INST";

/**
 * Generates Calibration Code in format:
 * - Equipos (hornos, bombas de vacío, balanzas, etc.): CCAL-EQ-MMYY-XXX
 * - Instrumentos (termómetros, sondas, etc.):           CCAL-INST-MMYY-XXX
 * Consecutive (001..999) runs continuously per category without resetting on month or year changes.
 */
export function generateCalibrationCode(
  category: CalibrationAssetCategory,
  consecutive: number,
  date = new Date()
): string {
  const { mm, yy } = getMonthYearParts(date);
  return `CCAL-${category}-${mm}${yy}-${pad3(consecutive)}`;
}

const REGEX_CALIB_EQ = /^CCAL-EQ-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;
const REGEX_CALIB_INST = /^CCAL-INST-(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/;

export function detectCalibrationAssetCategory(
  code: string
): CalibrationAssetCategory | null {
  const normalized = (code || "").trim().toUpperCase();
  if (REGEX_CALIB_EQ.test(normalized)) return "EQ";
  if (REGEX_CALIB_INST.test(normalized)) return "INST";
  return null;
}

export function validateCalibrationCode(code: string): boolean {
  return detectCalibrationAssetCategory(code) !== null;
}

/**
 * Computes the next continuous consecutive (1..999) for a calibration category (`EQ` or `INST`).
 * Never resets on month or year changes; continues incrementing indefinitely up to 999.
 */
export function getNextCalibrationSeq(
  existingCodes: string[],
  category: CalibrationAssetCategory
): number {
  const pattern = new RegExp(
    `^CCAL-${category}-(0[1-9]|1[0-2])\\d{2}-(\\d{3})$`
  );
  let maxSeq = 0;
  for (const raw of existingCodes) {
    const match = (raw || "").trim().toUpperCase().match(pattern);
    if (!match) continue;
    const seq = Number(match[2]);
    if (Number.isInteger(seq) && seq >= 1 && seq <= 999 && seq > maxSeq) {
      maxSeq = seq;
    }
  }
  return maxSeq >= 999 ? 999 : maxSeq + 1;
}

export function resolveCalibrationAssetCategory(
  tipo?: string | null
): CalibrationAssetCategory {
  const normalized = (tipo || "").trim().toLowerCase();
  if (
    normalized.includes("instrument") ||
    normalized.includes("termomet") ||
    normalized.includes("inst")
  ) {
    return "INST";
  }
  return "EQ";
}

export type LotAssetCategory =
  | "REA"
  | "SOL"
  | "CNS"
  | "EPP"
  | "VID"
  | "INS"
  | "EST";

export const LOT_CATEGORY_LABELS: Record<LotAssetCategory, string> = {
  REA: "Reactivo / Medio de Cultivo",
  SOL: "Solución / Agua de Dilución",
  CNS: "Consumible (Filtros, Pads, Bolsas)",
  EPP: "Elemento de Protección Personal",
  VID: "Vidriería / Material de Laboratorio",
  INS: "Instrumento de Laboratorio",
  EST: "Esterilización de Implementos (Proceso sin Kardex)",
};

export function mapInventarioTipoToLotCategory(
  tipo?: string | null
): LotAssetCategory {
  const normalized = (tipo || "").trim().toLowerCase();
  switch (normalized) {
    case "reactivo":
      return "REA";
    case "solucion_stock":
    case "solucion_estandar":
      return "SOL";
    case "consumible":
      return "CNS";
    case "epp":
      return "EPP";
    case "vidreria":
      return "VID";
    case "instrumento":
      return "INS";
    case "esterilizacion":
      return "EST";
    default:
      return "CNS";
  }
}

/**
 * Generates Inventory Lot Code in format:
 *   LOTE-<SIGLA>-MMYY-XXX
 * where SIGLA ∈ {REA, SOL, CNS, EPP, VID, INS, EST} and consecutive (001..999)
 * resets ONLY when the year (YY) changes (not on month changes).
 */
export function generateLotCode(
  category: LotAssetCategory,
  consecutive: number,
  date = new Date()
): string {
  const { mm, yy } = getMonthYearParts(date);
  return `LOTE-${category}-${mm}${yy}-${pad3(consecutive)}`;
}

const REGEX_LOT_CODE =
  /^LOTE-(REA|SOL|CNS|EPP|VID|INS|EST)-(0[1-9]|1[0-2])(\d{2})-(?!000)\d{3}$/;

export function detectLotCategory(code: string): LotAssetCategory | null {
  const match = (code || "").trim().toUpperCase().match(REGEX_LOT_CODE);
  return match ? (match[1] as LotAssetCategory) : null;
}

export function validateLotCode(code: string): boolean {
  return detectLotCategory(code) !== null;
}

/**
 * Computes next annual consecutive (1..999) for a lot category in `date`'s year (`YY`).
 * Continues incrementing across months of the same year and resets to 1 only when `YY` changes.
 */
export function getNextAnnualLotSeq(
  existingLotCodes: string[],
  category: LotAssetCategory,
  date = new Date()
): number {
  const { yy } = getMonthYearParts(date);
  const pattern = new RegExp(
    `^LOTE-${category}-(0[1-9]|1[0-2])(\\d{2})-(\\d{3})$`
  );
  let maxSeq = 0;
  for (const raw of existingLotCodes) {
    const match = (raw || "").trim().toUpperCase().match(pattern);
    if (!match) continue;
    const [, , codeYy, seqStr] = match;
    if (codeYy !== yy) continue;
    const seq = Number(seqStr);
    if (Number.isInteger(seq) && seq >= 1 && seq <= 999 && seq > maxSeq) {
      maxSeq = seq;
    }
  }
  return maxSeq >= 999 ? 999 : maxSeq + 1;
}

export function getAnalysisDateSegment(date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}${mm}${yy}`;
}

export type AnalysisAreaCategory = "MIC" | "FIS";

export const ANALYSIS_AREA_LABELS: Record<AnalysisAreaCategory, string> = {
  MIC: "Microbiológico",
  FIS: "Fisicoquímico",
};

export const ANALYSIS_AREA_CONFIG: Record<
  AnalysisAreaCategory,
  { digits: number; maxDaily: number }
> = {
  MIC: { digits: 3, maxDaily: 999 },
  FIS: { digits: 4, maxDaily: 9999 },
};

/**
 * Generates unique analysis code in format:
 *   - MIC (Microbiológico): A-MIC-DDMMYY-XXX (daily consecutive 001..999)
 *   - FIS (Fisicoquímico):  A-FIS-DDMMYY-XXXX (daily consecutive 0001..9999)
 * Resets to 001 / 0001 each calendar day.
 */
export function generateAnalysisCode(
  date = new Date(),
  seq = 1,
  area: AnalysisAreaCategory = "MIC"
): string {
  const { digits, maxDaily } = ANALYSIS_AREA_CONFIG[area];
  const dateSegment = getAnalysisDateSegment(date);
  const normalizedSeq = Number.isFinite(seq)
    ? Math.max(1, Math.min(maxDaily, Math.floor(seq)))
    : 1;
  const suffix = String(normalizedSeq).padStart(digits, "0");
  return `A-${area}-${dateSegment}-${suffix}`;
}

/**
 * Computes the next daily consecutive for `date` from existing analysis codes
 * of the given category (`MIC`: 1..999, `FIS`: 1..9999), resetting automatically
 * to 1 when the calendar day changes.
 */
export function getNextDailyAnalysisSeq(
  existingCodes: string[],
  date = new Date(),
  area: AnalysisAreaCategory = "MIC"
): number {
  const { digits, maxDaily } = ANALYSIS_AREA_CONFIG[area];
  const prefix = `A-${area}-${getAnalysisDateSegment(date)}-`;
  let maxSeq = 0;
  for (const raw of existingCodes) {
    const code = (raw || "").trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const rawSuffix = code.slice(prefix.length);
    if (rawSuffix.length !== digits || !/^\d+$/.test(rawSuffix)) continue;
    const suffix = Number(rawSuffix);
    if (
      Number.isInteger(suffix) &&
      suffix >= 1 &&
      suffix <= maxDaily &&
      suffix > maxSeq
    ) {
      maxSeq = suffix;
    }
  }
  return maxSeq >= maxDaily ? maxDaily : maxSeq + 1;
}

/**
 * Detects whether an analysis code matches valid Microbiológico (`MIC`, 3 digits)
 * or Fisicoquímico (`FIS`, 4 digits) format, or returns `null` if invalid.
 */
export function detectAnalysisAreaCategory(
  code: string
): AnalysisAreaCategory | null {
  const normalized = (code || "").trim().toUpperCase();
  if (
    /^A-MIC-(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])\d{2}-(?!000)\d{3}$/.test(
      normalized
    )
  ) {
    return "MIC";
  }
  if (
    /^A-FIS-(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])\d{2}-(?!0000)\d{4}$/.test(
      normalized
    )
  ) {
    return "FIS";
  }
  return null;
}

export function validateAnalysisCode(
  code: string,
  expectedArea?: AnalysisAreaCategory
): boolean {
  const detected = detectAnalysisAreaCategory(code);
  if (!detected) return false;
  return expectedArea ? detected === expectedArea : true;
}

export function inferStationCategoryFromMonitoringType(
  tipoMonitoreo?: string | null
): StationCategory {
  const normalized = (tipoMonitoreo || "").toLowerCase();
  if (normalized.includes("cliente externo")) return "cliente_externo";
  if (normalized.includes("piccap") || normalized.includes("evaluaci")) {
    return "prueba_evaluacion";
  }
  return "cartagena_localidad";
}
