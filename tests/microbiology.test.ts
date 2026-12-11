import test from "node:test";
import assert from "node:assert/strict";
import {
  areAllFiltersEditedSaved,
  areAllFiltersHumanConfirmed,
  createInitialFilterSlots,
  isFilterUnlockedForEditor,
  switchRecordFilterSlot,
} from "../src/modules/colony-counter/utils/filterSlots";
import {
  calculateColonyMetrics,
  calculateCompositeMultiDilution,
  clampFilteredVolumeMl,
  computeExcludedAreaFraction,
  computeOfficialMultiFilterReport,
  MAX_FILTERED_VOLUME_ML,
  MIN_FILTERED_VOLUME_ML,
} from "../src/modules/colony-counter/microbiology/calculator";
import {
  CALIBRATED_INCUBATORS,
  CALIBRATED_THERMOMETERS,
  CALIBRATED_VACUUM_PUMPS,
  consumeAnalysisInventory,
  createInitialLabInventoryState,
  estimateMicrobiologySupplies,
  getActiveFilterLots,
  getActiveSterilizationBatches,
  getActiveThermometers,
  resolveLotsByListboxLabel,
  syncDilutionsLength,
  validatePrePhotoAnalysis,
} from "../src/modules/colony-counter/data/labInventoryCatalog";
import {
  MONITORING_STATIONS,
  TEST_ITEMS_CATALOG,
} from "../src/modules/colony-counter/data/limsCatalog";
import {
  detectAnalysisAreaCategory,
  generateAnalysisCode,
  getNextDailyAnalysisSeq,
  validateAnalysisCode,
} from "../src/modules/colony-counter/utils/codesAndCrypto";
import {
  detectCalibrationAssetCategory,
  detectLotCategory,
  detectStationCategory,
  detectTestItemCategory,
  generateCalibrationCode,
  generateLotCode,
  generateMonitoringId,
  generateStationCode,
  generateTestItemCode,
  getNextAnnualLotSeq,
  getNextCalibrationSeq,
  getNextMonthlyTestItemSeq,
  validateCalibrationCode,
  validateLotCode,
  validateMonitoringId,
  validateStationCode,
  validateTestItemCode,
} from "../src/modules/colony-counter/utils/stationCodes";
import type {
  CircularROI,
  ColonyMarker,
  ExclusionZone,
  SampleMetadata,
} from "../src/modules/colony-counter/types";

function makeMetadata(overrides: Partial<SampleMetadata> = {}): SampleMetadata {
  return {
    analysisCode: "A-MIC-101226-001",
    stationId: "est-ctg-l2-01",
    stationCategory: "cartagena_localidad",
    testItemId: "item-l2-01",
    sampleCode: "IE-L2-1226-001",
    monitoringId: "MON-1226-001",
    monitoringUniqueCode: "EST-L2-1226-001",
    stationName: "Estación Bocana — Estabilizada de Mareas",
    matrixType: "Agua Superficial Ambiental",
    collectionDateTime: "2026-12-10T08:00",
    analysisDateTime: "2026-12-10T11:30",
    incubationEndDateTime: "2026-12-11T11:30",
    transitTempC: 4.5,
    preFiltrationTempC: 6.2,
    incubationTempC: 35,
    incubationHours: 24,
    waterCondition: "superficial_cristalina",
    filteredVolumeMl: 100,
    dilutionCount: 2,
    dilutionFactor: 1,
    dilutions: [
      { index: 1, factor: 1, volumeMl: 100 },
      { index: 2, factor: 1, volumeMl: 10 },
    ],
    blankConfirmed: true,
    thermometerId: "term-dig-01",
    thermometerCalibrationCode: "CCAL-INST-1226-019",
    incubatorId: "horno-mem-35",
    incubatorCalibrationCode: "CCAL-EQ-1226-011",
    vacuumPumpId: "bomba-vac-01",
    vacuumPumpCalibrationCode: "CCAL-EQ-1226-007",
    plateDiameterMm: 47,
    mediaLot: "LOTE-REA-1226-001",
    sterilizationBatchId: "LOTE-EST-1226-002",
    filterLotId: "LOTE-CNS-1226-001",
    absorbentPadLotId: "LOTE-CNS-1226-002",
    peptoneWaterLotId: "LOTE-SOL-1226-001",
    peptonePh: 7.0,
    peptoneConductivityUsCm: 38.5,
    peptoneDissolvedOxygenPct: 92.4,
    peptoneStorageTempC: 4.0,
    peptonePreAnalysisTempC: 20.5,
    whirlpakLotId: "LOTE-CNS-1226-003",
    sodiumThiosulfateUsed: "si",
    qcType: "Ítem de Ensayo Rutina",
    analystName: "Analista EPA",
    reviewerName: "Coordinador Lab",
    notes: "",
    confluentGrowth: false,
    ...overrides,
  };
}

function makeMarkers(
  counts: Array<{ category: ColonyMarker["category"]; count: number; diameterMm?: number }>
): ColonyMarker[] {
  const out: ColonyMarker[] = [];
  let idx = 0;
  for (const spec of counts) {
    for (let i = 0; i < spec.count; i++) {
      // Distribute evenly across 4 quadrants
      const q = idx % 4;
      const x = q === 0 || q === 2 ? 0.35 : 0.65;
      const y = q === 0 || q === 1 ? 0.35 : 0.65;
      out.push({
        id: `m-${idx}`,
        x,
        y,
        radiusNorm: 0.015,
        diameterMm: spec.diameterMm ?? 1.4,
        circularity: 0.9,
        category: spec.category,
        confidence: 95,
        source: "auto",
        createdAt: "2026-12-10T12:00:00Z",
      });
      idx++;
    }
  }
  return out;
}

const DEFAULT_ROI: CircularROI = {
  cx: 0.5,
  cy: 0.5,
  radius: 0.42,
  rimExclusionPct: 0,
  plateDiameterMm: 47,
};

test("m-ColiBlue24 sums Red + Blue as Total Coliforms and Blue as E. coli (EPA 10029)", () => {
  const markers = makeMarkers([
    { category: "ecoli", count: 15 },
    { category: "coliform_red", count: 25 },
    { category: "non_coliform", count: 12 },
  ]);
  const summary = calculateColonyMetrics(
    "m-coliblue24",
    markers,
    makeMetadata({ filteredVolumeMl: 50 }),
    DEFAULT_ROI,
    []
  );

  assert.equal(summary.ecoliCount, 15);
  assert.equal(summary.redColiformCount, 25);
  assert.equal(summary.totalColiformCount, 40);
  assert.equal(summary.nonColiformCount, 12);
  assert.equal(summary.totalVisibleCount, 52);
  assert.equal(summary.validityStatus, "valid");
  assert.equal(summary.primaryResultValue, 80); // (40 / 50) * 100
  assert.equal(summary.secondaryResultValue, 30); // (15 / 50) * 100
});

test("40 CFR Part 141 TNTC rule flags >200 total colonies on 47 mm filter even if target count is <80", () => {
  const markers = makeMarkers([
    { category: "ecoli", count: 25 },
    { category: "non_coliform", count: 180 },
  ]);
  const summary = calculateColonyMetrics(
    "m-coliblue24",
    markers,
    makeMetadata({ filteredVolumeMl: 100 }),
    DEFAULT_ROI,
    []
  );

  assert.equal(summary.totalVisibleCount, 205);
  assert.equal(summary.validityStatus, "tntc");
  assert.match(summary.formattedPrimaryResult, /TNTC/);
});

test("Zero colonies reports <1 UFC/100 mL for 100 mL sample and <10 for 10 mL sample", () => {
  const s100 = calculateColonyMetrics(
    "m-coliblue24",
    [],
    makeMetadata({ filteredVolumeMl: 100 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(s100.validityStatus, "below_detection");
  assert.equal(s100.formattedPrimaryResult, "< 1 UFC/100 mL");

  const s10 = calculateColonyMetrics(
    "m-coliblue24",
    [],
    makeMetadata({ filteredVolumeMl: 10 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(s10.formattedPrimaryResult, "< 10 UFC/100 mL");
});

test("m-FC (SM 9222 D) enforces 20-60 ideal range and marks outside as estimated", () => {
  const markersValid = makeMarkers([{ category: "fecal_blue", count: 36 }]);
  const validSummary = calculateColonyMetrics(
    "m-fc",
    markersValid,
    makeMetadata({ filteredVolumeMl: 100, incubationTempC: 44.5 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(validSummary.validityStatus, "valid");
  assert.equal(validSummary.primaryResultValue, 36);

  const markersLow = makeMarkers([{ category: "fecal_blue", count: 12 }]);
  const estSummary = calculateColonyMetrics(
    "m-fc",
    markersLow,
    makeMetadata({ filteredVolumeMl: 100, incubationTempC: 44.5 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(estSummary.validityStatus, "estimated");
  assert.match(estSummary.formattedPrimaryResult, /\(Est\.\)/);
});

test("Excluded area adjusts effective volume using SphereFlash proportion", () => {
  const roi: CircularROI = {
    cx: 0.5,
    cy: 0.5,
    radius: 0.4,
    rimExclusionPct: 10,
    plateDiameterMm: 47,
  };
  const zones: ExclusionZone[] = [
    { id: "ez-1", shape: "circle", cx: 0.5, cy: 0.5, radius: 0.1 },
  ];
  const frac = computeExcludedAreaFraction(roi, zones);
  assert.ok(frac > 0.12 && frac < 0.22);

  const markers = makeMarkers([{ category: "fecal_blue", count: 40 }]);
  const summary = calculateColonyMetrics(
    "m-fc",
    markers,
    makeMetadata({ filteredVolumeMl: 100 }),
    roi,
    zones
  );
  assert.ok(summary.effectiveVolumeMl < 90);
  assert.ok(summary.primaryResultValue > 44);
});

test("Holding time assessment detects >8h surface water violation and >10C transit", () => {
  const summary = calculateColonyMetrics(
    "m-coliblue24",
    makeMarkers([{ category: "ecoli", count: 30 }]),
    makeMetadata({
      matrixType: "Agua Superficial Ambiental",
      collectionDateTime: "2026-12-10T06:00",
      analysisDateTime: "2026-12-10T16:30",
      transitTempC: 12.5,
    }),
    DEFAULT_ROI,
    []
  );

  assert.equal(summary.holdingTime.withinHoldingTime, false);
  assert.equal(summary.holdingTime.tempCompliant, false);
  assert.equal(summary.holdingTime.elapsedHours, 10.5);
});

test("generateAnalysisCode uses A-MIC-DDMMYY-XXX format with daily 001-999 reset", () => {
  const day1 = new Date(2026, 11, 10);
  const day2 = new Date(2026, 11, 11);

  assert.equal(generateAnalysisCode(day1, 1), "A-MIC-101226-001");
  assert.equal(generateAnalysisCode(day1, 2), "A-MIC-101226-002");
  assert.equal(generateAnalysisCode(day1, 0), "A-MIC-101226-001");
  assert.equal(generateAnalysisCode(day1, 999), "A-MIC-101226-999");

  assert.equal(validateAnalysisCode("A-MIC-101226-002"), true);
  assert.equal(validateAnalysisCode("A-MIC-101226-999"), true);
  // Reject old 4-digit year format, old EPA-MIC prefix, and 000 sequence
  assert.equal(validateAnalysisCode("A-MIC-10122026-002"), false);
  assert.equal(validateAnalysisCode("EPA-MIC-101226-002"), false);
  assert.equal(validateAnalysisCode("A-MIC-101226-000"), false);

  const existing = ["A-MIC-101226-001", "A-MIC-101226-002"];
  assert.equal(getNextDailyAnalysisSeq(existing, day1), 3);
  assert.equal(getNextDailyAnalysisSeq(existing, day2), 1);
  assert.equal(validateAnalysisCode("A-MIC-101226-0001"), false);
});

test("generateAnalysisCode supports A-FIS-DDMMYY-XXXX with 4-digit daily 0001-9999 reset", () => {
  const day1 = new Date(2026, 11, 10);
  const day2 = new Date(2026, 11, 11);

  assert.equal(generateAnalysisCode(day1, 1, "FIS"), "A-FIS-101226-0001");
  assert.equal(generateAnalysisCode(day1, 25, "FIS"), "A-FIS-101226-0025");
  assert.equal(generateAnalysisCode(day1, 0, "FIS"), "A-FIS-101226-0001");
  assert.equal(generateAnalysisCode(day1, 9999, "FIS"), "A-FIS-101226-9999");
  assert.equal(generateAnalysisCode(day1, 15000, "FIS"), "A-FIS-101226-9999");

  assert.equal(detectAnalysisAreaCategory("A-MIC-111226-001"), "MIC");
  assert.equal(detectAnalysisAreaCategory("A-FIS-111226-0001"), "FIS");
  assert.equal(detectAnalysisAreaCategory("A-FIS-111226-9999"), "FIS");

  assert.equal(validateAnalysisCode("A-FIS-111226-0001"), true);
  assert.equal(validateAnalysisCode("A-FIS-111226-0001", "FIS"), true);
  assert.equal(validateAnalysisCode("A-FIS-111226-0001", "MIC"), false);
  assert.equal(validateAnalysisCode("A-MIC-111226-001", "FIS"), false);

  // Strict digit-count & non-zero validations
  assert.equal(validateAnalysisCode("A-FIS-111226-001"), false);
  assert.equal(validateAnalysisCode("A-MIC-111226-0001"), false);
  assert.equal(validateAnalysisCode("A-FIS-111226-0000"), false);
  assert.equal(validateAnalysisCode("A-FIS-11122026-0001"), false);

  const mixed = [
    "A-MIC-101226-001",
    "A-MIC-101226-002",
    "A-FIS-101226-0001",
    "A-FIS-101226-0042",
    "A-FIS-101226-999",
  ];
  assert.equal(getNextDailyAnalysisSeq(mixed, day1, "MIC"), 3);
  assert.equal(getNextDailyAnalysisSeq(mixed, day1, "FIS"), 43);
  assert.equal(getNextDailyAnalysisSeq(mixed, day2, "FIS"), 1);
  assert.equal(getNextDailyAnalysisSeq(mixed, day2, "MIC"), 1);
});

test("Station code generator and validator enforce all 4 official structures", () => {
  const refDate = new Date(2026, 11, 10); // Dec 2026 -> 1226 / 26

  const ctgCode = generateStationCode({
    category: "cartagena_localidad",
    localityNumber: 2,
    stationConsecutive: 1,
    date: refDate,
  });
  assert.equal(ctgCode, "EST-L2-1226-001");
  assert.equal(validateStationCode(ctgCode), true);
  assert.equal(detectStationCategory(ctgCode), "cartagena_localidad");

  const ceCode = generateStationCode({
    category: "cliente_externo",
    clientConsecutive: 12,
    stationConsecutive: 3,
    date: refDate,
  });
  assert.equal(ceCode, "EST-CE012-1226-03");
  assert.equal(validateStationCode(ceCode), true);
  assert.equal(detectStationCategory(ceCode), "cliente_externo");

  const ciCode = generateStationCode({
    category: "cliente_interno",
    clientConsecutive: 4,
    stationConsecutive: 2,
    date: refDate,
  });
  assert.equal(ciCode, "EST-CI004-1226-02");
  assert.equal(validateStationCode(ciCode), true);
  assert.equal(detectStationCategory(ciCode), "cliente_interno");

  const peCode = generateStationCode({
    category: "prueba_evaluacion",
    testConsecutive: 7,
    date: refDate,
  });
  assert.equal(peCode, "EST-PE-26-007");
  assert.equal(validateStationCode(peCode), true);
  assert.equal(detectStationCategory(peCode), "prueba_evaluacion");

  // Reject invalid / legacy codes (including old 2-digit Cartagena and old EST-PE001-26)
  assert.equal(validateStationCode("EST-BOC-01"), false);
  assert.equal(validateStationCode("EST-1226-001"), false);
  assert.equal(validateStationCode("EST-L2-1226-01"), false);
  assert.equal(validateStationCode("EST-PE001-26"), false);

  // Every catalog station & test item must match one of the 4 official patterns
  for (const st of MONITORING_STATIONS) {
    assert.equal(
      validateStationCode(st.stationUniqueCode),
      true,
      `Invalid station code in catalog: ${st.stationUniqueCode}`
    );
    assert.equal(detectStationCategory(st.stationUniqueCode), st.category);
  }
  for (const item of TEST_ITEMS_CATALOG) {
    assert.equal(
      validateStationCode(item.monitoringUniqueCode),
      true,
      `Invalid monitoringUniqueCode in test item: ${item.monitoringUniqueCode}`
    );
    assert.equal(
      validateTestItemCode(item.testItemCode),
      true,
      `Invalid testItemCode in catalog: ${item.testItemCode}`
    );
    assert.equal(
      validateMonitoringId(item.monitoringId),
      true,
      `Invalid monitoringId in catalog: ${item.monitoringId}`
    );
    assert.equal(detectTestItemCategory(item.testItemCode), item.category);
  }
});

test("Monitoring ID generator and validator enforce MON-MMYY-XXX (up to 999/month)", () => {
  const refDate = new Date(2026, 11, 10);
  assert.equal(generateMonitoringId(1, refDate), "MON-1226-001");
  assert.equal(generateMonitoringId(5, refDate), "MON-1226-005");
  assert.equal(generateMonitoringId(999, refDate), "MON-1226-999");

  assert.equal(validateMonitoringId("MON-1226-005"), true);
  assert.equal(validateMonitoringId("MON-1226-999"), true);
  // Reject old 4-digit format and 000
  assert.equal(validateMonitoringId("MON-1226-0005"), false);
  assert.equal(validateMonitoringId("MON-1226-000"), false);
  assert.equal(validateMonitoringId("PICCAP-2026-001"), false);
});

test("Test item code generator derives IE-* codes from station codes with 3-digit consecutives and PE exception", () => {
  assert.equal(generateTestItemCode("EST-L2-1226-001"), "IE-L2-1226-001");
  assert.equal(generateTestItemCode("EST-CE001-1226-01"), "IE-CE001-1226-001");
  assert.equal(generateTestItemCode("EST-CE001-1226-02"), "IE-CE001-1226-002");
  assert.equal(generateTestItemCode("EST-CE001-1226-01", 999), "IE-CE001-1226-999");
  assert.equal(generateTestItemCode("EST-CI002-1226-01"), "IE-CI002-1226-001");
  // Uses lab-entry MMYY when entryDate is provided and resets monthly consecutive to 001 on month change
  assert.equal(
    generateTestItemCode("EST-CI002-1026-01", 1, new Date(2026, 11, 10)),
    "IE-CI002-1226-001"
  );
  assert.equal(
    getNextMonthlyTestItemSeq(
      ["IE-CI002-1226-001", "IE-CI002-1226-002"],
      "EST-CI002-1026-01",
      new Date(2026, 11, 20)
    ),
    3
  );
  assert.equal(
    getNextMonthlyTestItemSeq(
      ["IE-CI002-1226-001", "IE-CI002-1226-999"],
      "EST-CI002-1026-01",
      new Date(2027, 0, 2)
    ),
    1
  );
  assert.equal(generateTestItemCode("EST-PE-26-001", 1), "IE-PE-26-001-01");
  assert.equal(generateTestItemCode("EST-PE-26-001", 2), "IE-PE-26-001-02");

  assert.equal(validateTestItemCode("IE-L2-1226-001"), true);
  assert.equal(validateTestItemCode("IE-CE001-1226-001"), true);
  assert.equal(validateTestItemCode("IE-CE001-1226-999"), true);
  assert.equal(validateTestItemCode("IE-CI001-1226-001"), true);
  assert.equal(validateTestItemCode("IE-PE-26-001-01"), true);

  // Reject old formats (including 2-digit CE/CI) and PE without item consecutive
  assert.equal(validateTestItemCode("IE-L2-2026-041"), false);
  assert.equal(validateTestItemCode("IE-CE001-1226-01"), false);
  assert.equal(validateTestItemCode("IE-CI001-1226-01"), false);
  assert.equal(validateTestItemCode("IE-PE001-26-A"), false);
  assert.equal(validateTestItemCode("IE-PE-26-001"), false);
});

test("APHA SM 9222 composite multi-dilution calculator prioritizes ideal-range plates and excludes TNTC", () => {
  const res = calculateCompositeMultiDilution([
    {
      id: "r1",
      label: "100 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 100,
      targetColonyCount: 165,
      totalBackgroundCount: 240,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
    {
      id: "r2",
      label: "10 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 10,
      targetColonyCount: 45,
      totalBackgroundCount: 60,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
    {
      id: "r3",
      label: "1 mL",
      methodId: "m-coliblue24",
      originalVolumeMl: 1,
      targetColonyCount: 6,
      totalBackgroundCount: 10,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
  ]);

  // Only 10 mL (45 colonies, within 20-80) should be included -> (45/10)*100 = 450 UFC/100 mL
  assert.equal(res.sumColonies, 45);
  assert.equal(res.sumEffectiveVolumeMl, 10);
  assert.equal(res.compositeUfcPer100Ml, 450);

  // Two ideal plates -> weighted average (40 + 25) / (10 + 5) * 100 = 433.33
  const weighted = calculateCompositeMultiDilution([
    {
      id: "w1",
      label: "10 mL",
      methodId: "m-fc",
      originalVolumeMl: 10,
      targetColonyCount: 40,
      totalBackgroundCount: 44,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
    {
      id: "w2",
      label: "5 mL",
      methodId: "m-fc",
      originalVolumeMl: 5,
      targetColonyCount: 25,
      totalBackgroundCount: 28,
      confluentGrowth: false,
      excludedAreaPct: 0,
    },
  ]);
  assert.equal(weighted.sumColonies, 65);
  assert.equal(weighted.sumEffectiveVolumeMl, 15);
  assert.ok(Math.abs((weighted.compositeUfcPer100Ml ?? 0) - 433.3333) < 0.1);
});

test("Filtered sample volume is strictly clamped between 0.1 mL and 100 mL", () => {
  assert.equal(MIN_FILTERED_VOLUME_ML, 0.1);
  assert.equal(MAX_FILTERED_VOLUME_ML, 100);

  assert.equal(clampFilteredVolumeMl(-5), 0.1);
  assert.equal(clampFilteredVolumeMl(0), 0.1);
  assert.equal(clampFilteredVolumeMl(0.05), 0.1);
  assert.equal(clampFilteredVolumeMl(0.1), 0.1);
  assert.equal(clampFilteredVolumeMl(33.5), 33.5);
  assert.equal(clampFilteredVolumeMl(100), 100);
  assert.equal(clampFilteredVolumeMl(100.1), 100);
  assert.equal(clampFilteredVolumeMl(250), 100);

  const overMax = calculateColonyMetrics(
    "m-coliblue24",
    makeMarkers([{ category: "ecoli", count: 25 }]),
    makeMetadata({ filteredVolumeMl: 250, dilutionFactor: 1 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(overMax.effectiveVolumeMl, 100);

  const belowMin = calculateColonyMetrics(
    "m-coliblue24",
    makeMarkers([{ category: "ecoli", count: 25 }]),
    makeMetadata({ filteredVolumeMl: 0.01, dilutionFactor: 1 }),
    DEFAULT_ROI,
    []
  );
  assert.equal(belowMin.effectiveVolumeMl, 0.1);
});

test("Supplies estimator computes mandatory blank, plates, filters, pads and serial dilution tubes", () => {
  // 2 direct dilutions -> 2 + 1 blank = 3 ampoules/filters/petri/pads, 0 tubes
  const direct2 = estimateMicrobiologySupplies("m-coliblue24", [
    { index: 1, factor: 1, volumeMl: 10 },
    { index: 2, factor: 1, volumeMl: 1 },
  ]);
  assert.equal(direct2.mandatoryBlanks, 1);
  assert.equal(direct2.mediaAmpoules, 3);
  assert.equal(direct2.membraneFilters47mm, 3);
  assert.equal(direct2.petriDishes47mm, 3);
  assert.equal(direct2.absorbentPads, 3);
  assert.equal(direct2.dilutionTubes10ml, 0);

  // 2 dilutions up to 10^-2 -> 3 items, 2 tubes (10^-1 to 10^-2)
  const dil2 = estimateMicrobiologySupplies("m-fc", [
    { index: 1, factor: 10, volumeMl: 1 },
    { index: 2, factor: 100, volumeMl: 1 },
  ]);
  assert.equal(dil2.mediaAmpoules, 3);
  assert.equal(dil2.dilutionTubes10ml, 2);

  // 5 dilutions (max) up to 10^-4 -> 6 items, 4 tubes (10^-1 to 10^-4)
  const expanded = syncDilutionsLength(
    [
      { index: 1, factor: 1, volumeMl: 10 },
      { index: 2, factor: 10, volumeMl: 1 },
    ],
    5
  );
  assert.equal(expanded.length, 5);
  const dil5 = estimateMicrobiologySupplies("m-coliblue24", expanded);
  assert.equal(dil5.mediaAmpoules, 6);
  assert.equal(dil5.membraneFilters47mm, 6);
  assert.equal(dil5.dilutionTubes10ml, 4);
});

test("Active inventory filters only valid calibrated thermometers and a single filter lot", () => {
  const thermometers = getActiveThermometers();
  assert.ok(thermometers.length >= 1);
  assert.ok(thermometers.every((t) => t.vigente === true));

  const filterLots = getActiveFilterLots();
  assert.equal(filterLots.length, 1);
  assert.equal(filterLots[0].inUse, true);
});

test("Pre-photo validator blocks missing fields and incubation timing outside 22-26h, and unlocks when complete", () => {
  const validMeta = makeMetadata();
  const ok = validatePrePhotoAnalysis(true, "m-coliblue24", validMeta);
  assert.equal(ok.valid, true);
  assert.equal(ok.missingFields.length, 0);

  const missingMany = validatePrePhotoAnalysis(
    true,
    "m-coliblue24",
    makeMetadata({
      blankConfirmed: false,
      waterCondition: "",
      thermometerId: "",
      thermometerCalibrationCode: "",
      filterLotId: "",
      sodiumThiosulfateUsed: "",
      qcType: "" as unknown as SampleMetadata["qcType"],
      peptonePh: null,
      peptoneDissolvedOxygenPct: null,
      peptoneStorageTempC: null,
      peptonePreAnalysisTempC: null,
      incubationEndDateTime: "2026-12-10T18:00", // only 6.5 h
    })
  );
  assert.equal(missingMany.valid, false);
  assert.ok(missingMany.missingFields.length >= 11);
  assert.ok(
    missingMany.missingFields.some((m) => m.includes("%OD")) &&
      missingMany.missingFields.some((m) => m.includes("almacenamiento")) &&
      missingMany.missingFields.some((m) => m.includes("previa al análisis")) &&
      missingMany.missingFields.some((m) => m.includes("condición del agua")) &&
      missingMany.missingFields.some((m) => m.includes("control (QC)")) &&
      !missingMany.missingFields.some((m) => /aspecto/i.test(m))
  );
});

test("Calibration code generator and validator enforce CCAL-EQ-MMYY-XXX and CCAL-INST-MMYY-XXX continuously across years", () => {
  const nov26 = new Date(2026, 10, 15);
  const dec26 = new Date(2026, 11, 10);
  const jan27 = new Date(2027, 0, 5);

  const eqCode = generateCalibrationCode("EQ", 11, dec26);
  const instCode = generateCalibrationCode("INST", 19, dec26);
  assert.equal(eqCode, "CCAL-EQ-1226-011");
  assert.equal(instCode, "CCAL-INST-1226-019");
  assert.equal(validateCalibrationCode(eqCode), true);
  assert.equal(validateCalibrationCode(instCode), true);
  assert.equal(detectCalibrationAssetCategory(eqCode), "EQ");
  assert.equal(detectCalibrationAssetCategory(instCode), "INST");

  // Reject legacy formats, 4-digit format, and 000 sequence
  assert.equal(validateCalibrationCode("CAL-TERM-2026-019"), false);
  assert.equal(validateCalibrationCode("CAL-INC-2026-011"), false);
  assert.equal(validateCalibrationCode("CAL-BV-2026-007"), false);
  assert.equal(validateCalibrationCode("CCAL-EQ-1226-0011"), false);
  assert.equal(validateCalibrationCode("CCAL-EQ-1226-000"), false);

  // Continuous sequence per category across months and across year changes (001..999)
  const existing = [
    generateCalibrationCode("EQ", 1, nov26),
    generateCalibrationCode("EQ", 2, dec26),
    generateCalibrationCode("INST", 1, nov26),
    generateCalibrationCode("INST", 2, jan27),
  ];
  assert.equal(getNextCalibrationSeq(existing, "EQ"), 3);
  assert.equal(getNextCalibrationSeq(existing, "INST"), 3);
  assert.equal(generateCalibrationCode("EQ", getNextCalibrationSeq(existing, "EQ"), jan27), "CCAL-EQ-0127-003");

  for (const t of CALIBRATED_THERMOMETERS) {
    assert.equal(validateCalibrationCode(t.calibrationCode), true);
    assert.equal(detectCalibrationAssetCategory(t.calibrationCode), "INST");
  }
  for (const eq of [...CALIBRATED_INCUBATORS, ...CALIBRATED_VACUUM_PUMPS]) {
    assert.equal(validateCalibrationCode(eq.calibrationCode), true);
    assert.equal(detectCalibrationAssetCategory(eq.calibrationCode), "EQ");
  }
});

test("Lot code generator and annual sequence support all 6 siglas (REA, SOL, CNS, EPP, VID, INS) and reset only on year change", () => {
  const nov26 = new Date(2026, 10, 15);
  const dec26 = new Date(2026, 11, 10);
  const jan27 = new Date(2027, 0, 5);

  const examples = [
    { cat: "REA" as const, expected: "LOTE-REA-1226-001" },
    { cat: "SOL" as const, expected: "LOTE-SOL-1226-001" },
    { cat: "CNS" as const, expected: "LOTE-CNS-1226-001" },
    { cat: "EPP" as const, expected: "LOTE-EPP-1226-001" },
    { cat: "VID" as const, expected: "LOTE-VID-1226-001" },
    { cat: "INS" as const, expected: "LOTE-INS-1226-001" },
    { cat: "EST" as const, expected: "LOTE-EST-1226-001" },
  ];
  for (const ex of examples) {
    const code = generateLotCode(ex.cat, 1, dec26);
    assert.equal(code, ex.expected);
    assert.equal(validateLotCode(code), true);
    assert.equal(detectLotCategory(code), ex.cat);
  }

  // Reject legacy codes and 000 sequence
  assert.equal(validateLotCode("MCB24-2612A"), false);
  assert.equal(validateLotCode("FLT-MF47-2612-U1"), false);
  assert.equal(validateLotCode("LOTE-REA-1226-000"), false);

  // Month change within same year (Nov 26 -> Dec 26) does NOT reset consecutive
  const existingRea = [generateLotCode("REA", 1, nov26), generateLotCode("REA", 2, nov26)];
  assert.equal(getNextAnnualLotSeq(existingRea, "REA", dec26), 3);

  // Year change (Dec 26 -> Jan 27) DOES reset consecutive back to 1
  assert.equal(getNextAnnualLotSeq(existingRea, "REA", jan27), 1);
});

test("Inventory consumption deducts quantities, is idempotent, and automatically retires exhausted lot + creates replacement", () => {
  const initState = createInitialLabInventoryState();
  const meta = makeMetadata({
    dilutions: [
      { index: 1, factor: 1, volumeMl: 10 },
      { index: 2, factor: 10, volumeMl: 1 },
    ],
    dilutionCount: 2,
  });

  // First analysis consumes 3 ampoules (2 dil + 1 blank) from LOTE-REA-1226-001 (25 -> 22)
  const first = consumeAnalysisInventory(initState, "ana-test-1", "m-coliblue24", meta, new Date(2026, 11, 10));
  assert.equal(first.alreadyConsumed, false);
  const reaAfter1 = first.nextInventory.mediaLots.find((m) => m.lotCode === "LOTE-REA-1226-001");
  assert.equal(reaAfter1?.remainingQty, 22);
  const fltAfter1 = first.nextInventory.membraneFilterLots.find((f) => f.code === "LOTE-CNS-1226-001");
  assert.equal(fltAfter1?.remainingQty, 17);

  // Re-validating same analysisId is idempotent (no double deduction)
  const repeat = consumeAnalysisInventory(first.nextInventory, "ana-test-1", "m-coliblue24", meta, new Date(2026, 11, 10));
  assert.equal(repeat.alreadyConsumed, true);
  assert.equal(
    repeat.nextInventory.mediaLots.find((m) => m.lotCode === "LOTE-REA-1226-001")?.remainingQty,
    22
  );

  // Exhaust filter lot (remaining 2, consumes 3 -> hits 0 -> retired inUse:false, creates next CNS lot 005)
  const lowFilterState = {
    ...initState,
    membraneFilterLots: initState.membraneFilterLots.map((f) =>
      f.code === "LOTE-CNS-1226-001" ? { ...f, remainingQty: 2 } : f
    ),
  };
  const rotated = consumeAnalysisInventory(
    lowFilterState,
    "ana-test-exhaust",
    "m-coliblue24",
    meta,
    new Date(2026, 11, 10)
  );
  const oldFilter = rotated.nextInventory.membraneFilterLots.find(
    (f) => f.code === "LOTE-CNS-1226-001"
  );
  assert.equal(oldFilter?.inUse, false);
  assert.equal(oldFilter?.remainingQty, 0);
  const activeFilters = getActiveFilterLots(rotated.nextInventory.membraneFilterLots);
  assert.equal(activeFilters.length, 1);
  // Existing CNS codes were 001, 002, 003, 004 -> next annual consecutive in 2026 is 005
  assert.equal(activeFilters[0].code, "LOTE-CNS-1226-005");
  assert.equal(activeFilters[0].remainingQty, 20);
  assert.ok(
    rotated.rotatedLots.some(
      (r) =>
        r.exhaustedCode === "LOTE-CNS-1226-001" &&
        r.replacementCode === "LOTE-CNS-1226-005"
    )
  );
  // Sterilization batches (EST) are non-deductible (no Kardex)
  assert.equal(
    rotated.rotatedLots.some((r) => r.category === "EST"),
    false
  );
  assert.deepEqual(
    rotated.nextInventory.sterilizationBatches,
    initState.sterilizationBatches
  );
});

test("LOTE-EST sterilization lots sort newest-first and resolveLotsByListboxLabel routes each listbox accurately", () => {
  const initState = createInitialLabInventoryState();
  const estBatches = getActiveSterilizationBatches(initState.sterilizationBatches);
  assert.deepEqual(
    estBatches.map((b) => b.code),
    ["LOTE-EST-1226-002", "LOTE-EST-1226-001", "LOTE-EST-1126-003"]
  );

  assert.deepEqual(
    resolveLotsByListboxLabel("Lote Medio / Ampolla", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-REA-1226-001"]
  );
  assert.deepEqual(
    resolveLotsByListboxLabel("Lote de Esterilización de Implementos", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-EST-1226-002", "LOTE-EST-1226-001", "LOTE-EST-1126-003"]
  );
  assert.deepEqual(
    resolveLotsByListboxLabel("Lote Filtros 0,45 µm (En Uso Actual — Único)", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-CNS-1226-001"]
  );
  assert.deepEqual(
    resolveLotsByListboxLabel("Lote de Pads Absorbentes", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-CNS-1226-002"]
  );
  assert.deepEqual(
    resolveLotsByListboxLabel("Lote Bolsas Whirl-Pak® Esterilizadas", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-CNS-1226-003"]
  );
  assert.deepEqual(
    resolveLotsByListboxLabel("Lote Agua Peptonada", initState, "m-coliblue24").map((l) => l.code),
    ["LOTE-SOL-1226-001", "LOTE-SOL-1226-002"]
  );
});

test("Multi-filter slots match dilutionCount, unlock sequentially in editor, and require all human confirmations", () => {
  const meta = makeMetadata({
    dilutionCount: 2,
    dilutions: [
      { index: 1, factor: 1, volumeMl: 100 },
      { index: 2, factor: 10, volumeMl: 10 },
    ],
  });
  const slots = createInitialFilterSlots("m-coliblue24", meta);
  assert.equal(slots.length, 2);
  assert.equal(slots[0].volumeMl, 100);
  assert.equal(slots[1].factor, 10);
  assert.equal(slots[1].volumeMl, 10);

  // Sequential editor lock: Filter 1 unlocked, Filter 2 locked until Filter 1 editSaved
  assert.equal(isFilterUnlockedForEditor(slots, 0), true);
  assert.equal(isFilterUnlockedForEditor(slots, 1), false);
  assert.equal(areAllFiltersEditedSaved(slots), false);
  assert.equal(areAllFiltersHumanConfirmed(slots), false);

  slots[0].originalImageDataUrl = "data:image/png;base64,AAA";
  slots[0].editSaved = true;
  assert.equal(isFilterUnlockedForEditor(slots, 1), true);
  assert.equal(areAllFiltersEditedSaved(slots), false);

  slots[1].originalImageDataUrl = "data:image/png;base64,BBB";
  slots[1].editSaved = true;
  assert.equal(areAllFiltersEditedSaved(slots), true);
  assert.equal(areAllFiltersHumanConfirmed(slots), false);

  // Human confirmation required for ALL filters
  slots[0].humanConfirmed = true;
  assert.equal(areAllFiltersHumanConfirmed(slots), false);
  slots[1].humanConfirmed = true;
  assert.equal(areAllFiltersHumanConfirmed(slots), true);

  // Switching filter slot loads that slot's volume & factor into record.metadata
  const mockRecord = {
    id: "ana-multi",
    analysisCreated: true,
    methodId: "m-coliblue24" as const,
    status: "draft" as const,
    originalImageDataUrl: slots[0].originalImageDataUrl,
    enhancedImageDataUrl: "",
    thumbnailDataUrl: "",
    imageWidth: 100,
    imageHeight: 100,
    roi: slots[0].roi,
    exclusionZones: [],
    enhancements: slots[0].enhancements,
    detectionParams: slots[0].detectionParams,
    markers: [],
    autoSnapshot: null,
    metadata: meta,
    calculation: slots[0].calculation,
    filterSlots: slots,
    activeFilterIndex: 0,
    auditTrail: [],
    integrityHash: "h",
    createdAt: "2026-12-11T00:00:00Z",
    updatedAt: "2026-12-11T00:00:00Z",
    approvedAt: null,
  };
  const switched = switchRecordFilterSlot(mockRecord, 1);
  assert.equal(switched.activeFilterIndex, 1);
  assert.equal(switched.metadata.filteredVolumeMl, 10);
  assert.equal(switched.metadata.dilutionFactor, 10);
  assert.equal(switched.originalImageDataUrl, "data:image/png;base64,BBB");
});

test("computeOfficialMultiFilterReport selects one coherent filter set per APHA SM 9222 J so E. coli is ALWAYS <= Total Coliforms", () => {
  const meta = makeMetadata({
    dilutionCount: 2,
    dilutions: [
      { index: 1, factor: 1, volumeMl: 10 },
      { index: 2, factor: 1, volumeMl: 1 },
    ],
  });
  const slots = createInitialFilterSlots("m-coliblue24", meta);

  // Filter 1 (10 mL): 23 E. coli + 8 Red = 31 Total (IN ideal range 20-80)
  slots[0].markers = makeMarkers([
    { category: "ecoli", count: 23 },
    { category: "coliform_red", count: 8 },
  ]);
  // Filter 2 (1 mL): 26 E. coli + 124 Red = 150 Total (ABOVE ideal range > 80)
  slots[1].markers = makeMarkers([
    { category: "ecoli", count: 26 },
    { category: "coliform_red", count: 124 },
  ]);

  const report = computeOfficialMultiFilterReport("m-coliblue24", slots, meta);
  // Only Filter 1 (31 in 20-80) must be selected for BOTH Total Coliforms AND E. coli!
  assert.deepEqual(report.selectedFilterIndices, [0]);
  assert.equal(report.selectionMode, "ideal_single");
  assert.equal(report.primaryResultValue, 310);
  assert.equal(report.secondaryResultValue, 230);
  assert.ok(
    (report.secondaryResultValue ?? 0) <= (report.primaryResultValue ?? 0),
    `E. coli (${report.secondaryResultValue}) must never exceed Total Coliforms (${report.primaryResultValue})`
  );
  assert.equal(report.filters[0].selectedForReport, true);
  assert.equal(report.filters[1].selectedForReport, false);

  // Case 2: Both filters in ideal range -> weighted composite over BOTH filters for BOTH targets
  slots[0].markers = makeMarkers([
    { category: "ecoli", count: 30 },
    { category: "coliform_red", count: 20 },
  ]); // 50 in 10 mL
  slots[1].volumeMl = 5;
  slots[1].markers = makeMarkers([
    { category: "ecoli", count: 15 },
    { category: "coliform_red", count: 10 },
  ]); // 25 in 5 mL
  const composite = computeOfficialMultiFilterReport("m-coliblue24", slots, meta);
  assert.deepEqual(composite.selectedFilterIndices, [0, 1]);
  assert.equal(composite.selectionMode, "ideal_composite");
  assert.equal(composite.primaryResultValue, 500); // (50 + 25) / (10 + 5) * 100
  assert.equal(composite.secondaryResultValue, 300); // (30 + 15) / (10 + 5) * 100
  assert.ok((composite.secondaryResultValue ?? 0) <= (composite.primaryResultValue ?? 0));

  // Case 3: Both non-TNTC filters above 80 -> select filter closest to 80 (least crowded)
  slots[0].markers = makeMarkers([
    { category: "ecoli", count: 40 },
    { category: "coliform_red", count: 140 },
  ]); // 180 in 10 mL
  slots[1].volumeMl = 1;
  slots[1].markers = makeMarkers([
    { category: "ecoli", count: 20 },
    { category: "coliform_red", count: 85 },
  ]); // 105 in 1 mL
  const above = computeOfficialMultiFilterReport("m-coliblue24", slots, meta);
  assert.deepEqual(above.selectedFilterIndices, [1]);
  assert.equal(above.selectionMode, "estimated_closest");
  assert.equal(above.primaryResultValue, 10500);
  assert.equal(above.secondaryResultValue, 2000);
  assert.ok((above.secondaryResultValue ?? 0) <= (above.primaryResultValue ?? 0));

  // Case 4: All filters TNTC (> 200) -> select most diluted filter (smallest volume)
  slots[0].markers = makeMarkers([{ category: "coliform_red", count: 220 }]);
  slots[1].markers = makeMarkers([{ category: "coliform_red", count: 210 }]);
  const tntc = computeOfficialMultiFilterReport("m-coliblue24", slots, meta);
  assert.deepEqual(tntc.selectedFilterIndices, [1]);
  assert.equal(tntc.validityStatus, "tntc");
});
