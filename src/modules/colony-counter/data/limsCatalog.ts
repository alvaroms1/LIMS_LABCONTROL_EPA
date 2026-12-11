import type { SampleMatrixType } from "../types";
import {
  generateMonitoringId,
  generateStationCode,
  generateTestItemCode,
  STATION_CATEGORY_META,
  type StationCategory,
} from "../utils/stationCodes";

export interface MonitoringStationOption {
  id: string;
  category: StationCategory;
  categoryLabel: string;
  stationUniqueCode: string;
  name: string;
  zone: string;
  defaultMatrix: SampleMatrixType;
}

export interface TestItemOption {
  id: string;
  stationId: string;
  category: StationCategory;
  testItemCode: string;
  matrixType: SampleMatrixType;
  monitoringId: string;
  monitoringUniqueCode: string;
  stationName: string;
  collectionDateTime: string;
  defaultTransitTempC: number;
  description: string;
}

const CATALOG_DATE = new Date(2026, 11, 10); // Diciembre 2026 -> 1226 / 26

const CODE_L2_01 = generateStationCode({
  category: "cartagena_localidad",
  localityNumber: 2,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_L2_02 = generateStationCode({
  category: "cartagena_localidad",
  localityNumber: 2,
  stationConsecutive: 2,
  date: CATALOG_DATE,
});
const CODE_L1_01 = generateStationCode({
  category: "cartagena_localidad",
  localityNumber: 1,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_L3_01 = generateStationCode({
  category: "cartagena_localidad",
  localityNumber: 3,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_CE001_01 = generateStationCode({
  category: "cliente_externo",
  clientConsecutive: 1,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_CE001_02 = generateStationCode({
  category: "cliente_externo",
  clientConsecutive: 1,
  stationConsecutive: 2,
  date: CATALOG_DATE,
});
const CODE_CI001_01 = generateStationCode({
  category: "cliente_interno",
  clientConsecutive: 1,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_CI002_01 = generateStationCode({
  category: "cliente_interno",
  clientConsecutive: 2,
  stationConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_PE001 = generateStationCode({
  category: "prueba_evaluacion",
  testConsecutive: 1,
  date: CATALOG_DATE,
});
const CODE_PE002 = generateStationCode({
  category: "prueba_evaluacion",
  testConsecutive: 2,
  date: CATALOG_DATE,
});

export const MONITORING_STATIONS: MonitoringStationOption[] = [
  {
    id: "est-ctg-l2-01",
    category: "cartagena_localidad",
    categoryLabel: STATION_CATEGORY_META.cartagena_localidad.shortLabel,
    stationUniqueCode: CODE_L2_01,
    name: "Estación Bocana — Estabilizada de Mareas",
    zone: "Localidad 2 • Zona Norte / La Boquilla",
    defaultMatrix: "Agua Marina / Costera",
  },
  {
    id: "est-ctg-l2-02",
    category: "cartagena_localidad",
    categoryLabel: STATION_CATEGORY_META.cartagena_localidad.shortLabel,
    stationUniqueCode: CODE_L2_02,
    name: "Ciénaga de la Virgen — Canal Norte",
    zone: "Localidad 2 • Cuerpo de Agua Estuarino",
    defaultMatrix: "Agua Superficial Ambiental",
  },
  {
    id: "est-ctg-l1-01",
    category: "cartagena_localidad",
    categoryLabel: STATION_CATEGORY_META.cartagena_localidad.shortLabel,
    stationUniqueCode: CODE_L1_01,
    name: "Caño Juan Angola — Tramo Urbano",
    zone: "Localidad 1 • Histórica y del Caribe Norte",
    defaultMatrix: "Agua Superficial Ambiental",
  },
  {
    id: "est-ctg-l3-01",
    category: "cartagena_localidad",
    categoryLabel: STATION_CATEGORY_META.cartagena_localidad.shortLabel,
    stationUniqueCode: CODE_L3_01,
    name: "Bahía de Cartagena — Zona Industrial Mamonal",
    zone: "Localidad 3 • Industrial y de la Bahía",
    defaultMatrix: "Vertimiento",
  },
  {
    id: "est-ce-001-01",
    category: "cliente_externo",
    categoryLabel: STATION_CATEGORY_META.cliente_externo.shortLabel,
    stationUniqueCode: CODE_CE001_01,
    name: "Cliente Externo 001 — Planta Industrial Mamonal (Estación 01)",
    zone: "Vertimiento Industrial — Caja de Aforo Principal",
    defaultMatrix: "Vertimiento",
  },
  {
    id: "est-ce-001-02",
    category: "cliente_externo",
    categoryLabel: STATION_CATEGORY_META.cliente_externo.shortLabel,
    stationUniqueCode: CODE_CE001_02,
    name: "Cliente Externo 001 — Planta Industrial Mamonal (Estación 02)",
    zone: "Cuerpo Receptor — Punto Aguas Abajo",
    defaultMatrix: "Agua Superficial Ambiental",
  },
  {
    id: "est-ci-001-01",
    category: "cliente_interno",
    categoryLabel: STATION_CATEGORY_META.cliente_interno.shortLabel,
    stationUniqueCode: CODE_CI001_01,
    name: "Cliente Interno 001 — Red Interna Laboratorio EPA Bocana",
    zone: "Control Interno — Agua de Proceso y Lavado",
    defaultMatrix: "Agua Potable",
  },
  {
    id: "est-ci-002-01",
    category: "cliente_interno",
    categoryLabel: STATION_CATEGORY_META.cliente_interno.shortLabel,
    stationUniqueCode: CODE_CI002_01,
    name: "Cliente Interno 002 — Sede Administrativa EPA Manga",
    zone: "Control Interno — Tanque y Punto de Consumo",
    defaultMatrix: "Agua Potable",
  },
  {
    id: "est-pe-001",
    category: "prueba_evaluacion",
    categoryLabel: STATION_CATEGORY_META.prueba_evaluacion.shortLabel,
    stationUniqueCode: CODE_PE001,
    name: "Prueba de Evaluación PICCAP 001 — Coliformes Totales y E. coli",
    zone: "Programa Interlaboratorio PICCAP / Evaluación Externa",
    defaultMatrix: "Agua Potable",
  },
  {
    id: "est-pe-002",
    category: "prueba_evaluacion",
    categoryLabel: STATION_CATEGORY_META.prueba_evaluacion.shortLabel,
    stationUniqueCode: CODE_PE002,
    name: "Prueba de Evaluación PICCAP 002 — Coliformes Termotolerantes (m-FC)",
    zone: "Programa Interlaboratorio PICCAP / Evaluación Externa",
    defaultMatrix: "Agua Superficial Ambiental",
  },
];

export const TEST_ITEMS_CATALOG: TestItemOption[] = [
  {
    id: "item-l2-01",
    stationId: "est-ctg-l2-01",
    category: "cartagena_localidad",
    testItemCode: generateTestItemCode(CODE_L2_01),
    matrixType: "Agua Marina / Costera",
    monitoringId: generateMonitoringId(1, CATALOG_DATE),
    monitoringUniqueCode: CODE_L2_01,
    stationName: "Estación Bocana — Estabilizada de Mareas",
    collectionDateTime: "2026-12-10T07:30",
    defaultTransitTempC: 4.2,
    description: "Compuerta de mareas — flujo entrante",
  },
  {
    id: "item-l2-02",
    stationId: "est-ctg-l2-02",
    category: "cartagena_localidad",
    testItemCode: generateTestItemCode(CODE_L2_02),
    matrixType: "Agua Superficial Ambiental",
    monitoringId: generateMonitoringId(2, CATALOG_DATE),
    monitoringUniqueCode: CODE_L2_02,
    stationName: "Ciénaga de la Virgen — Canal Norte",
    collectionDateTime: "2026-12-10T08:15",
    defaultTransitTempC: 4.8,
    description: "Sector manglar norte — columna superficial",
  },
  {
    id: "item-l1-01",
    stationId: "est-ctg-l1-01",
    category: "cartagena_localidad",
    testItemCode: generateTestItemCode(CODE_L1_01),
    matrixType: "Agua Superficial Ambiental",
    monitoringId: generateMonitoringId(3, CATALOG_DATE),
    monitoringUniqueCode: CODE_L1_01,
    stationName: "Caño Juan Angola — Tramo Urbano",
    collectionDateTime: "2026-12-10T09:00",
    defaultTransitTempC: 4.6,
    description: "Puente Las Palmas — tramo medio",
  },
  {
    id: "item-l3-01",
    stationId: "est-ctg-l3-01",
    category: "cartagena_localidad",
    testItemCode: generateTestItemCode(CODE_L3_01),
    matrixType: "Vertimiento",
    monitoringId: generateMonitoringId(4, CATALOG_DATE),
    monitoringUniqueCode: CODE_L3_01,
    stationName: "Bahía de Cartagena — Zona Industrial Mamonal",
    collectionDateTime: "2026-12-10T06:50",
    defaultTransitTempC: 4.0,
    description: "Efluente industrial — zona portuaria",
  },
  {
    id: "item-ce001-01",
    stationId: "est-ce-001-01",
    category: "cliente_externo",
    testItemCode: generateTestItemCode(CODE_CE001_01),
    matrixType: "Vertimiento",
    monitoringId: generateMonitoringId(5, CATALOG_DATE),
    monitoringUniqueCode: CODE_CE001_01,
    stationName: "Cliente Externo 001 — Planta Industrial Mamonal (Estación 01)",
    collectionDateTime: "2026-12-10T09:10",
    defaultTransitTempC: 4.2,
    description: "PTAR industrial — salida tratada",
  },
  {
    id: "item-ce001-02",
    stationId: "est-ce-001-02",
    category: "cliente_externo",
    testItemCode: generateTestItemCode(CODE_CE001_02),
    matrixType: "Agua Superficial Ambiental",
    monitoringId: generateMonitoringId(5, CATALOG_DATE),
    monitoringUniqueCode: CODE_CE001_02,
    stationName: "Cliente Externo 001 — Planta Industrial Mamonal (Estación 02)",
    collectionDateTime: "2026-12-10T09:30",
    defaultTransitTempC: 4.4,
    description: "Cuerpo receptor — 50 m aguas abajo",
  },
  {
    id: "item-ci001-01",
    stationId: "est-ci-001-01",
    category: "cliente_interno",
    testItemCode: generateTestItemCode(CODE_CI001_01),
    matrixType: "Agua Potable",
    monitoringId: generateMonitoringId(6, CATALOG_DATE),
    monitoringUniqueCode: CODE_CI001_01,
    stationName: "Cliente Interno 001 — Red Interna Laboratorio EPA Bocana",
    collectionDateTime: "2026-12-10T10:00",
    defaultTransitTempC: 3.8,
    description: "Grifo área de microbiología — control interno",
  },
  {
    id: "item-ci002-01",
    stationId: "est-ci-002-01",
    category: "cliente_interno",
    testItemCode: generateTestItemCode(CODE_CI002_01),
    matrixType: "Agua Potable",
    monitoringId: generateMonitoringId(7, CATALOG_DATE),
    monitoringUniqueCode: CODE_CI002_01,
    stationName: "Cliente Interno 002 — Sede Administrativa EPA Manga",
    collectionDateTime: "2026-12-10T10:20",
    defaultTransitTempC: 4.0,
    description: "Tanque principal — verificación sanitaria",
  },
  {
    id: "item-pe001-01",
    stationId: "est-pe-001",
    category: "prueba_evaluacion",
    testItemCode: generateTestItemCode(CODE_PE001, 1),
    matrixType: "Agua Potable",
    monitoringId: generateMonitoringId(8, CATALOG_DATE),
    monitoringUniqueCode: CODE_PE001,
    stationName: "Prueba de Evaluación PICCAP 001 — Coliformes Totales y E. coli",
    collectionDateTime: "2026-12-10T08:00",
    defaultTransitTempC: 4.0,
    description: "Vial 01 ensayo de aptitud PICCAP (m-ColiBlue24)",
  },
  {
    id: "item-pe001-02",
    stationId: "est-pe-001",
    category: "prueba_evaluacion",
    testItemCode: generateTestItemCode(CODE_PE001, 2),
    matrixType: "Agua Potable",
    monitoringId: generateMonitoringId(8, CATALOG_DATE),
    monitoringUniqueCode: CODE_PE001,
    stationName: "Prueba de Evaluación PICCAP 001 — Coliformes Totales y E. coli",
    collectionDateTime: "2026-12-10T08:02",
    defaultTransitTempC: 4.0,
    description: "Vial 02 réplica ensayo de aptitud PICCAP (m-ColiBlue24)",
  },
  {
    id: "item-pe002-01",
    stationId: "est-pe-002",
    category: "prueba_evaluacion",
    testItemCode: generateTestItemCode(CODE_PE002, 1),
    matrixType: "Agua Superficial Ambiental",
    monitoringId: generateMonitoringId(9, CATALOG_DATE),
    monitoringUniqueCode: CODE_PE002,
    stationName: "Prueba de Evaluación PICCAP 002 — Coliformes Termotolerantes (m-FC)",
    collectionDateTime: "2026-12-10T08:05",
    defaultTransitTempC: 4.0,
    description: "Vial 01 ensayo de aptitud PICCAP (m-FC 44.5 °C)",
  },
  {
    id: "item-pe002-02",
    stationId: "est-pe-002",
    category: "prueba_evaluacion",
    testItemCode: generateTestItemCode(CODE_PE002, 2),
    matrixType: "Agua Superficial Ambiental",
    monitoringId: generateMonitoringId(9, CATALOG_DATE),
    monitoringUniqueCode: CODE_PE002,
    stationName: "Prueba de Evaluación PICCAP 002 — Coliformes Termotolerantes (m-FC)",
    collectionDateTime: "2026-12-10T08:07",
    defaultTransitTempC: 4.0,
    description: "Vial 02 réplica ensayo de aptitud PICCAP (m-FC 44.5 °C)",
  },
];

export function getTestItemsByStation(stationId: string): TestItemOption[] {
  return TEST_ITEMS_CATALOG.filter((item) => item.stationId === stationId);
}
