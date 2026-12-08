import { accuracyDailySum, dailyAccuracy, duringVsOutside, flagSpans, forecastMeanDaily, materialConsumption, monthlyConsumption, seasonLines, shutdownEffects, yearOnYear } from "./dailySelectors";
import { accuracyByUnit, forecastByUnit, forecastSeriesTable, shutdownDays } from "./totalsSelectors";
import { materialRows, ratingCounts, shutdownPairs, spendByMonth, spendLines, spendRowsInScope, spendTotal } from "./spendSelectors";
import { addDays, daysBetween, rolling, sumArrays } from "./units";
import { DEFAULT_SELECTION, type Selection } from "../state/selection";
import type { AccuracyDaily, AccuracyTotalRow, ConsumptionDaily, ConsumptionMonthly, ForecastDaily, ForecastTotalRow, SpendRow } from "./types";

const sel = (o: Partial<Selection> = {}): Selection => ({ ...DEFAULT_SELECTION, ...o });
const uoms = new Map([["A", "EA"], ["B", "EA"], ["C", "L"]]);
type Plant = "HZL_DEMO_01" | "HZL_DEMO_02";
const P1: Plant = "HZL_DEMO_01";
const P2: Plant = "HZL_DEMO_02";

const cons: ConsumptionDaily = {
  start_date: "2025-01-01", end_date: "2025-01-04", days: 4, shutdown_flags: { HZL_DEMO_01: "0110", HZL_DEMO_02: "0000" },
  series: [
    { plant_id: P1, material_id: "A", material_type: "ZSPR", q: [10, 1, 1, 10] },
    { plant_id: P1, material_id: "B", material_type: "ZSPN", q: [20, 2, 2, 20] },
    { plant_id: P1, material_id: "C", material_type: "ZSPR", q: [5, 5, 5, 5] },
    { plant_id: P2, material_id: "A", material_type: "ZSPR", q: [7, 7, 7, 7] },
  ],
};

describe("units and dates", () => {
  it("adds days without drift and measures spans", () => {
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(daysBetween("2025-01-01", "2025-03-01")).toBe(59);
  });
  it("sums element-wise and rolls averages", () => {
    expect(sumArrays([[1, 2], [3, 4]], 2)).toEqual([4, 6]);
    expect(rolling([2, 4, 6], 2)).toEqual([2, 3, 5]);
  });
});

describe("consumption selectors", () => {
  it("never adds units: A+B (EA) are summed, C (L) is excluded", () => {
    const rows = materialConsumption(cons, sel({}), uoms);
    expect(rows.map((r) => r.material_id).sort()).toEqual(["A", "B", "C"]);
    expect(rows.find((r) => r.material_id === "C")!.unit).toBe("L");
  });
  it("flagSpans finds consecutive shutdown days", () => {
    expect(flagSpans("0110")).toEqual([{ start: 1, end: 2 }]);
    expect(flagSpans([1, 1, 0, 1])).toEqual([{ start: 0, end: 1 }, { start: 3, end: 3 }]);
    expect(flagSpans("")).toEqual([]);
  });
  it("duringVsOutside is a ratio of averages, not an average of ratios", () => {
    const r = duringVsOutside([10, 1, 1, 10], "0110");
    expect(r).toMatchObject({ shutdownDays: 2, normalDays: 2, duringAvg: 1, outsideAvg: 10, ratio: 0.1 });
    expect(duringVsOutside([5, 5], "00").ratio).toBeNull();
  });
  it("shutdownEffects compares a completed shutdown with the days just before it", () => {
    const ev = [{ event_id: "E", plant_id: P1, start_date: "2025-01-03", end_date: "2025-01-04", days: 2, status: "COMPLETED" as const, by_type: {} }, { event_id: "F", plant_id: P1, start_date: "2026-01-01", end_date: "2026-01-02", days: 2, status: "PLANNED" as const, by_type: {} }];
    const e = shutdownEffects([10, 10, 1, 1], "2025-01-01", ev, "EA");
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ duringAvg: 1, beforeAvg: 10, ratio: 0.1 });
  });
  const monthly: ConsumptionMonthly = { columns: [], rows: [[P1, "ZSPR", "A", "2024-01", 100, 0], [P1, "ZSPN", "B", "2024-01", 50, 0], [P1, "ZSPR", "A", "2025-01", 150, 2], [P1, "ZSPR", "C", "2025-01", 9, 0], [P2, "ZSPR", "A", "2025-01", 1, 0]] };
  it("monthly quantities are filtered by plant, type, material and unit", () => {
    expect(monthlyConsumption(monthly, sel({}), P1, uoms, "EA").map((p) => p.qty)).toEqual([150, 150]);
    expect(monthlyConsumption(monthly, sel({ type: "ZSPN" }), P1, uoms, "EA").map((p) => p.qty)).toEqual([50]);
    expect(monthlyConsumption(monthly, sel({ material: "A" }), P1, uoms, "EA").map((p) => p.qty)).toEqual([100, 150]);
  });
  it("year on year is (this-last)/last of the same month", () => {
    const y = yearOnYear([{ month: "2024-01", qty: 100, shutdownDays: 0 }, { month: "2025-01", qty: 150, shutdownDays: 0 }]);
    expect(y[0].changePct).toBeNull();
    expect(y[1].changePct).toBe(50);
  });
  it("seasonality uses the published index for a type and derives it for one material", () => {
    const rows = [{ plant_id: P1, material_type: "ZSPR" as const, calendar_month: "01", avg_month_qty: 10, index: 0.9 }];
    expect(seasonLines(rows, monthly, sel({ type: "ZSPR" }), [P1], uoms)[0]).toMatchObject({ label: "ZSPR", source: "seasonality.json" });
    expect(seasonLines(rows, monthly, sel({ material: "A" }), [P1], uoms)[0].source).toBe("derived from consumption_monthly.json");
  });
});

const fdaily: ForecastDaily = {
  plant_id: P1, kind: "forecast", start_date: "2026-01-01", end_date: "2026-01-02", days: 2, shutdown_flags: [0, 1], planned_maintenance_qty: [0, 3],
  series: [
    { material_id: "A", material_type: "ZSPR", mean: [1, 2], low: [0, 1], high: [2, 3] },
    { material_id: "B", material_type: "ZSPN", mean: [10, 20], low: [5, 9], high: [15, 30] },
    { material_id: "C", material_type: "ZSPR", mean: [100, 100], low: [1, 1], high: [1, 1] },
  ],
};
describe("forecast selectors", () => {
  it("daily mean adds only the means, in one unit", () => {
    expect(forecastMeanDaily(fdaily, sel({}), uoms, "EA")).toEqual([11, 22]);
    expect(forecastMeanDaily(fdaily, sel({}), uoms, "L")).toEqual([100, 100]);
    expect(forecastMeanDaily(fdaily, sel({ type: "ZSPR" }), uoms, "EA")).toEqual([1, 2]);
  });
  const row = (m: string, t: "ZSPR" | "ZSPN", h: 3 | 6 | 12, f: number, plant: Plant = P1): ForecastTotalRow => ({ level: "series", plant_id: plant, material_type: t, material_id: m, horizon_months: h, window_start: "2026-01-01", window_end: "2026-03-31", forecast_total: f, range_low: f * 0.9, range_high: f * 1.2, shutdown_days_in_window: null });
  const totals = [row("A", "ZSPR", 3, 100), row("B", "ZSPN", 3, 50), row("C", "ZSPR", 3, 7), row("A", "ZSPR", 3, 999, P2), { ...row("A", "ZSPR", 3, 1000), level: "plant" as const, material_id: null, material_type: null, shutdown_days_in_window: 15 }];
  it("per-unit totals add series rows, keep units apart and exclude the other plant", () => {
    const c = forecastByUnit(totals, sel({}), P1, uoms);
    expect(c.find((x) => x.uom === "EA")).toMatchObject({ forecast: 150, materials: 2 });
    expect(c.find((x) => x.uom === "L")).toMatchObject({ forecast: 7, materials: 1 });
    expect(forecastByUnit(totals, sel({ type: "ZSPN" }), P1, uoms)).toHaveLength(1);
    expect(forecastByUnit(totals, sel({ material: "A" }), P1, uoms)[0].forecast).toBe(100);
    expect(forecastByUnit(totals, sel({ material: "A" }), P2, uoms)[0].forecast).toBe(999);
  });
  it("reads shutdown days from the published plant row", () => {
    expect(shutdownDays(totals, P1)[3]).toBe(15);
    expect(shutdownDays(totals, P2)[3]).toBeNull();
  });
  it("series table has one row per plant and material", () => {
    expect(forecastSeriesTable(totals, sel({ plant: "compare" }), uoms)).toHaveLength(4);
  });
});

const adaily: AccuracyDaily = {
  plant_id: P1, kind: "backtest", start_date: "2025-01-01", end_date: "2025-01-02", days: 2, note: "", shutdown_flags: [0, 1],
  series: [
    { material_id: "A", material_type: "ZSPR", actual: [10, 10], predicted: [8, 12], low: [5, 11], high: [12, 15] },
    { material_id: "B", material_type: "ZSPN", actual: [10, 0], predicted: [10, 0], low: [9, 0], high: [11, 1] },
    { material_id: "C", material_type: "ZSPR", actual: [4, 4], predicted: [4, 4], low: [3, 3], high: [5, 5] },
  ],
};
describe("accuracy selectors", () => {
  it("WAPE, bias and coverage are computed from sums over each unit", () => {
    const [ea, l] = dailyAccuracy(adaily, sel({}), uoms);
    expect(ea.unit).toBe("EA");
    expect(ea.wapePct).toBeCloseTo(((2 + 2) / 30) * 100, 6);
    expect(ea.biasPct).toBeCloseTo(0, 6);
    expect(ea.coveragePct).toBeCloseTo((3 / 4) * 100, 6);
    expect(l.wapePct).toBe(0);
  });
  it("daily sums actual and predicted in one unit", () => {
    expect(accuracyDailySum(adaily, sel({}), uoms, "EA")).toEqual({ actual: [20, 10], predicted: [18, 12] });
  });
  const arow = (m: string, a: number, p: number, h: 3 | 6 | 12 = 3): AccuracyTotalRow => ({ level: "series", plant_id: P1, material_type: "ZSPR", material_id: m, horizon_months: h, window_start: "2025-01-01", window_end: "2025-03-31", actual: a, predicted: p, error: p - a, pct_error: ((p - a) / a) * 100 });
  it("total error % is recomputed from sums, and a single material keeps its published value", () => {
    const rows = [arow("A", 100, 90), arow("B", 300, 330)];
    const c = accuracyByUnit(rows, sel({}), P1, uoms)[0];
    expect(c).toMatchObject({ actual: 400, predicted: 420, error: 20 });
    expect(c.pctError).toBeCloseTo(5, 6); // not (-10% + 10%) / 2 = 0
    expect(accuracyByUnit(rows, sel({ material: "A" }), P1, uoms)[0].pctError).toBeCloseTo(-10, 6);
  });
  it("shutdown pairs and rating counts follow the selection", () => {
    const rows = [
      { plant_id: P1, material_type: "ZSPR" as const, day_type: "shutdown" as const, days: 1, wape_pct: 1, bias_pct: 1, interval_coverage_pct: 1 },
      { plant_id: P1, material_type: "ZSPR" as const, day_type: "normal" as const, days: 2, wape_pct: 2, bias_pct: 2, interval_coverage_pct: 2 },
    ];
    const g = shutdownPairs(rows, sel({ type: "ZSPR" }));
    expect(g).toHaveLength(1);
    expect(g[0].pairs[0].shutdown?.wape_pct).toBe(1);
    expect(shutdownPairs(rows, sel({ plant: "compare" }))).toHaveLength(2);
    const m = [{ plant_id: P1, material_type: "ZSPR" as const, material_id: "A", rating: "good" as const }, { plant_id: P1, material_type: "ZSPN" as const, material_id: "B", rating: "poor" as const }] as never;
    expect(ratingCounts(materialRows(m, sel({})))).toEqual({ good: 1, fair: 0, poor: 1 });
    expect(ratingCounts(materialRows(m, sel({ type: "ZSPN" })))).toEqual({ good: 0, fair: 0, poor: 1 });
  });
});

const sp = (month: string, t: "ZSPR" | "ZSPN", plan: number, po: number, plant: Plant = P1): SpendRow => ({ month, plant_id: plant, material_type: t, plan_value_inr: plan, actual_po_value_inr: po, actual_gr_value_inr: po, variance_inr: plan - po, variance_pct: null });
describe("spend selectors", () => {
  const rows = [sp("2025-01", "ZSPR", 100, 150), sp("2025-01", "ZSPN", 50, 40), sp("2025-02", "ZSPR", 100, 100), sp("2025-01", "ZSPR", 1000, 1, P2)];
  it("filters by plant and type and ignores a material (spend has no material field)", () => {
    expect(spendRowsInScope(rows, sel({}))).toHaveLength(3);
    expect(spendRowsInScope(rows, sel({ type: "ZSPN", material: "X" }))).toHaveLength(1);
    expect(spendRowsInScope(rows, sel({ plant: "compare" }))).toHaveLength(4);
  });
  it("variance % is recomputed from the sums", () => {
    const m = spendByMonth(spendRowsInScope(rows, sel({})));
    expect(m[0]).toMatchObject({ month: "2025-01", plan: 150, actualPo: 190, variance: -40 });
    expect(m[0].variancePct).toBeCloseTo((-40 / 150) * 100, 6);
    expect(spendTotal(spendRowsInScope(rows, sel({}))).variance).toBe(-40);
  });
  it("ranks plant x type x month by absolute variance", () => {
    const l = spendLines(spendRowsInScope(rows, sel({})));
    expect(l[0]).toMatchObject({ type: "ZSPR", month: "2025-01", variance: -50 });
    expect(l).toHaveLength(3);
  });
});
