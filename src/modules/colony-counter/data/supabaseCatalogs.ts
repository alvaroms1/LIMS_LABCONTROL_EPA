import type { SampleMatrixType } from "../types";
import {
  STATION_CATEGORY_META,
  detectCalibrationAssetCategory,
  detectLotCategory,
  detectStationCategory,
  validateCalibrationCode,
} from "../../../utils/limsCodes";
import type { MonitoringStationOption, TestItemOption } from "./limsCatalog";
import type {
  CalibratedEquipmentOption,
  LabInventoryState,
  LabLotOption,
  MediaLotOption,
  PeptoneWaterLotOption,
} from "./labInventoryCatalog";

export interface MicrobiologyReviewerOption {
  id: string;
  fullName: string;
  role: string;
}

export interface MicrobiologyUserContext {
  id: string;
  email: string;
  fullName: string;
  role: string;
  reviewers: MicrobiologyReviewerOption[];
}

export interface MicrobiologyCatalogBundle {
  user: MicrobiologyUserContext;
  stations: MonitoringStationOption[];
  testItems: TestItemOption[];
  thermometers: CalibratedEquipmentOption[];
  incubators: CalibratedEquipmentOption[];
  vacuumPumps: CalibratedEquipmentOption[];
  inventory: LabInventoryState;
  todayAnalysisCodes: string[];
}

export interface SupabaseStationRow {
  id: string;
  nombre: string;
  codigo_estacion: string | null;
  tipo_matriz: string | null;
  categoria_estacion?: string | null;
  zona?: string | null;
}

export interface SupabaseMuestraRow {
  id: string;
  codigo_interno: string;
  id_monitoreo: string | null;
  estacion_id: string | null;
  fecha_recoleccion: string;
  hora_monitoreo?: string | null;
  nombre_muestra?: string | null;
  metricas?: Record<string, any> | null;
}

export interface SupabaseEquipoRow {
  id: string;
  codigo_interno: string | null;
  codigo_calibracion: string | null;
  nombre: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  estado_calibracion: string | null;
  proxima_calibracion: string | null;
}

export interface SupabaseInventarioRow {
  id: string;
  codigo_interno: string | null;
  nombre: string;
  tipo: string;
  cantidad_stock: number | string | null;
  unidad_medida: string | null;
  lote: string | null;
  fecha_vencimiento: string | null;
  estado: string | null;
  en_uso?: boolean | null;
  categoria_micro?: string | null;
  parametros_calidad?: Record<string, any> | null;
  ensayo_destinado?: string | null;
  notas?: string | null;
}

function mapSampleMatrixType(raw?: string | null): SampleMatrixType {
  const norm = (raw || "").toLowerCase();
  if (norm.includes("potable")) return "Agua Potable";
  if (norm.includes("marina") || norm.includes("costera") || norm.includes("salob")) {
    return "Agua Marina / Costera";
  }
  if (norm.includes("vertimiento") || norm.includes("residual") || norm.includes("industrial")) {
    return "Vertimiento";
  }
  if (norm.includes("alimento") || norm.includes("superficie")) {
    return "Alimento / Superficie";
  }
  return "Agua Superficial Ambiental";
}

function toLocalDateTimeInput(rawIso?: string | null, horaStr?: string | null): string {
  if (!rawIso) return "";
  const parsed = new Date(rawIso);
  if (Number.isNaN(parsed.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const datePart = `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate()
  )}`;
  if (horaStr && /^\d{2}:\d{2}/.test(horaStr.trim())) {
    return `${datePart}T${horaStr.trim().slice(0, 5)}`;
  }
  return `${datePart}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export function mapStationsFromSupabase(
  rows: SupabaseStationRow[]
): MonitoringStationOption[] {
  return rows.map((row) => {
    const code = (row.codigo_estacion || "").trim().toUpperCase();
    const detected = detectStationCategory(code);
    const cat =
      detected ??
      (row.categoria_estacion && row.categoria_estacion in STATION_CATEGORY_META
        ? (row.categoria_estacion as keyof typeof STATION_CATEGORY_META)
        : "cartagena_localidad");
    return {
      id: row.id,
      category: cat,
      categoryLabel: STATION_CATEGORY_META[cat].shortLabel,
      stationUniqueCode: code || "EST-L1-1226-001",
      name: row.nombre,
      zone: row.zona || row.tipo_matriz || STATION_CATEGORY_META[cat].shortLabel,
      defaultMatrix: mapSampleMatrixType(row.tipo_matriz),
    };
  });
}

export function mapTestItemsFromSupabase(
  rows: SupabaseMuestraRow[],
  stations: MonitoringStationOption[]
): TestItemOption[] {
  const stationById = new Map(stations.map((s) => [s.id, s]));
  return rows.map((m) => {
    const st = m.estacion_id ? stationById.get(m.estacion_id) : undefined;
    const category = st?.category ?? "cartagena_localidad";
    const transitRaw = Number(
      m.metricas?.recepcion?.temperatura ?? m.metricas?.temperatura_recepcion ?? 4.0
    );
    return {
      id: m.id,
      stationId: m.estacion_id || "",
      category,
      testItemCode: m.codigo_interno,
      matrixType: st?.defaultMatrix ?? "Agua Superficial Ambiental",
      monitoringId: m.id_monitoreo || "SIN-MON",
      monitoringUniqueCode: st?.stationUniqueCode || "",
      stationName: st?.name || "Estación sin asignar",
      collectionDateTime: toLocalDateTimeInput(m.fecha_recoleccion, m.hora_monitoreo),
      defaultTransitTempC: Number.isFinite(transitRaw) ? transitRaw : 4.0,
      description:
        m.nombre_muestra ||
        (m.metricas?._tipoMonitoreo as string | undefined) ||
        "Ítem de ensayo ingresado",
    };
  });
}

export function mapEquipmentFromSupabase(rows: SupabaseEquipoRow[]): {
  thermometers: CalibratedEquipmentOption[];
  incubators: CalibratedEquipmentOption[];
  vacuumPumps: CalibratedEquipmentOption[];
} {
  const todayStr = new Date().toISOString().slice(0, 10);

  const validCalibrated = rows.filter((eq) => {
    if (eq.estado_calibracion !== "calibrado") return false;
    if (!eq.codigo_calibracion || !validateCalibrationCode(eq.codigo_calibracion)) {
      return false;
    }
    if (eq.proxima_calibracion && eq.proxima_calibracion < todayStr) {
      return false;
    }
    return true;
  });

  const mapped: CalibratedEquipmentOption[] = validCalibrated.map((eq) => {
    const calCode = eq.codigo_calibracion!;
    const cat = detectCalibrationAssetCategory(calCode) ?? "EQ";
    const brandModel = [eq.marca, eq.modelo].filter(Boolean).join(" • ");
    return {
      id: eq.id,
      assetCategory: cat,
      name: eq.nombre,
      modelOrSerial: brandModel || eq.codigo_interno || "Control Metrológico",
      calibrationCode: calCode,
      validUntil: eq.proxima_calibracion || "Vigente",
      vigente: true,
    };
  });

  const allInst = mapped.filter((m) => m.assetCategory === "INST");
  const allEq = mapped.filter((m) => m.assetCategory === "EQ");

  const thermometersMatched = allInst.filter((t) =>
    /(term[oó]|sonda|pt100|digital|patr[oó]n)/i.test(t.name)
  );
  const incubatorsMatched = allEq.filter((i) =>
    /(horno|incub|ba[nñ]o|estufa|termost)/i.test(i.name)
  );
  const pumpsMatched = allEq.filter((p) =>
    /(bomba|vac[ií]o|manifold|filtrac)/i.test(p.name)
  );

  return {
    thermometers: thermometersMatched.length > 0 ? thermometersMatched : allInst,
    incubators: incubatorsMatched.length > 0 ? incubatorsMatched : allEq,
    vacuumPumps: pumpsMatched.length > 0 ? pumpsMatched : allEq,
  };
}

export function mapInventoryFromSupabase(
  rows: SupabaseInventarioRow[],
  consumedAnalysisIds: string[] = []
): LabInventoryState {
  const mediaLots: MediaLotOption[] = [];
  const sterilizationBatches: LabLotOption[] = [];
  const membraneFilterLots: LabLotOption[] = [];
  const absorbentPadLots: LabLotOption[] = [];
  const peptoneWaterLots: PeptoneWaterLotOption[] = [];
  const whirlpakBagLots: LabLotOption[] = [];
  const exhaustedLotCodes: string[] = [];

  for (const row of rows) {
    const code = (row.lote || row.codigo_interno || "").trim().toUpperCase();
    const lotCategory = detectLotCategory(code);
    if (!lotCategory) continue;

    const stock = Number(row.cantidad_stock ?? 0);
    const inUse = row.en_uso !== false && (lotCategory === "EST" || (stock > 0 && row.estado !== "agotado" && row.estado !== "vencido"));
    if (!inUse && (stock <= 0 || row.estado === "agotado")) {
      exhaustedLotCodes.push(code);
    }

    const label = `${code} — ${row.nombre}`;
    const common: LabLotOption = {
      id: code,
      code,
      lotCategory,
      description: row.nombre,
      label,
      initialQty: Math.max(stock, 25),
      remainingQty: stock,
      unit: row.unidad_medida || "und.",
      inUse,
    };

    const nameLower = `${row.nombre} ${row.ensayo_destinado || ""} ${row.notas || ""}`.toLowerCase();
    const microTag = (row.categoria_micro || "").toLowerCase();

    if (lotCategory === "EST" || row.tipo === "esterilizacion" || microTag === "sterilization") {
      sterilizationBatches.push({
        ...common,
        lotCategory: "EST",
        unit: "proceso",
        inUse: row.en_uso !== false,
      });
      continue;
    }

    if (lotCategory === "REA" && (microTag === "media_coliblue" || nameLower.includes("coliblue"))) {
      mediaLots.push({
        lotCode: code,
        lotCategory: "REA",
        methodId: "m-coliblue24",
        description: row.nombre,
        label,
        expiresOn: row.fecha_vencimiento || "2027-12-31",
        initialQty: Math.max(stock, 25),
        remainingQty: stock,
        unit: row.unidad_medida || "amp.",
        inUse,
      });
      continue;
    }

    if (lotCategory === "REA" && (microTag === "media_mfc" || nameLower.includes("m-fc") || nameLower.includes("mfc") || nameLower.includes("rosol"))) {
      mediaLots.push({
        lotCode: code,
        lotCategory: "REA",
        methodId: "m-fc",
        description: row.nombre,
        label,
        expiresOn: row.fecha_vencimiento || "2027-12-31",
        initialQty: Math.max(stock, 25),
        remainingQty: stock,
        unit: row.unidad_medida || "amp.",
        inUse,
      });
      continue;
    }

    if (lotCategory === "SOL" && (microTag === "peptone_water" || nameLower.includes("pepton") || nameLower.includes("diluci"))) {
      const pq = row.parametros_calidad || {};
      peptoneWaterLots.push({
        ...common,
        lotCategory: "SOL",
        defaultPh: Number(pq.defaultPh ?? 7.0),
        defaultConductivityUsCm: Number(pq.defaultConductivityUsCm ?? 38.5),
        defaultDissolvedOxygenPct: Number(pq.defaultDissolvedOxygenPct ?? 92.4),
        defaultStorageTempC: Number(pq.defaultStorageTempC ?? 4.0),
        defaultPreAnalysisTempC: Number(pq.defaultPreAnalysisTempC ?? 20.5),
      });
      continue;
    }

    if (lotCategory === "CNS") {
      if (microTag === "membrane_filter" || nameLower.includes("filtro") || nameLower.includes("membrana") || nameLower.includes("0.45")) {
        membraneFilterLots.push(common);
      } else if (microTag === "absorbent_pad" || nameLower.includes("pad") || nameLower.includes("almohadilla")) {
        absorbentPadLots.push(common);
      } else if (microTag === "whirlpak" || nameLower.includes("whirl") || nameLower.includes("bolsa")) {
        whirlpakBagLots.push(common);
      }
    }
  }

  return {
    mediaLots,
    sterilizationBatches,
    membraneFilterLots,
    absorbentPadLots,
    peptoneWaterLots,
    whirlpakBagLots,
    consumedAnalysisIds,
    exhaustedLotCodes,
  };
}
