import { classSummary, filterByScope, filterUrgency, KPI_KEYS, latestKpi, locationByType, materialOptions, qtyByUom, sortReorder, splitByLocation, splitByType, urgencyCounts } from "./selectors";
import { DEFAULT_SELECTION, parseSelection, serializeSelection, type Selection } from "../state/selection";
import { kpiFile, movement, reorderFile, STOCK_ROWS } from "../test/fixtures";

const sel = (o: Partial<Selection>): Selection => ({ ...DEFAULT_SELECTION, ...o });

describe("filterByScope", () => {
  it("plant 1, all types", () => expect(filterByScope(STOCK_ROWS, sel({})).map((r) => r.material_id)).toEqual(["M1", "M2", "M3"]));
  it("plant 2", () => expect(filterByScope(STOCK_ROWS, sel({ plant: "2" }))).toHaveLength(1));
  it("compare keeps both plants", () => expect(filterByScope(STOCK_ROWS, sel({ plant: "compare" }))).toHaveLength(4));
  it("type filter", () => expect(filterByScope(STOCK_ROWS, sel({ type: "ZSPN" })).map((r) => r.material_id)).toEqual(["M2"]));
  it("single material, compare", () => expect(filterByScope(STOCK_ROWS, sel({ plant: "compare", material: "M1" }))).toHaveLength(2));
  it("empty result", () => expect(filterByScope(STOCK_ROWS, sel({ type: "ZSPN", material: "M1" }))).toEqual([]));
});

describe("quantities", () => {
  it("sums per unit of measure, never across units", () => {
    expect(qtyByUom(STOCK_ROWS.filter((r) => r.plant_id === "HZL_DEMO_01"))).toEqual([
      { uom: "EA", qty: 120, lines: 2 },
      { uom: "L", qty: 50, lines: 1 },
    ]);
  });
  it("splits by type and location with value sorted descending", () => {
    const rows = STOCK_ROWS.filter((r) => r.plant_id === "HZL_DEMO_01");
    expect(splitByType(rows).map((s) => [s.key, s.value_inr])).toEqual([["ZSPN", 5000], ["ZSPR", 1200]]);
    expect(splitByLocation(rows).map((s) => [s.key, s.value_inr])).toEqual([["CONS", 5200], ["MAIN", 1000]]);
  });
  it("location x type matrix", () => {
    const m = locationByType(STOCK_ROWS.filter((r) => r.plant_id === "HZL_DEMO_01"));
    expect(m.locations).toEqual(["CONS", "MAIN"]);
    expect(m.value.ZSPR).toEqual({ CONS: 200, MAIN: 1000 });
  });
});

describe("movement classes", () => {
  it("is empty when every line is ACTIVE", () => {
    const s = classSummary(movement.rows);
    expect(s.map((x) => x.lines)).toEqual([0, 0, 0]);
    expect(s.every((x) => x.maxDaysNotMoved === null)).toBe(true);
  });
  it("sums value and max days for a class", () => {
    const rows = movement.rows.map((r, i) => (i < 2 ? { ...r, movement_class: "SLOW_MOVING", days_since_last_movement: 90 + i } : r));
    const slow = classSummary(rows)[0];
    expect(slow).toMatchObject({ lines: 2, value_inr: 6000, maxDaysNotMoved: 91 });
  });
});

describe("kpi", () => {
  it("latest month per plant", () => expect(latestKpi(kpiFile.rows, "HZL_DEMO_01")?.month).toBe("2025-12"));
  it("carries worsening flags", () => expect(latestKpi(kpiFile.rows, "HZL_DEMO_01")?.worsening_kpis).toEqual(["days_of_cover"]));
  it("lists the five KPIs with a trend field each", () => expect(KPI_KEYS.map((k) => k.trend)).toHaveLength(5));
});

describe("reorder", () => {
  it("sorts critical first", () => expect(sortReorder(reorderFile.rows).map((r) => r.urgency)).toEqual(["CRITICAL", "HIGH", "LOW"]));
  it("counts and filters by urgency", () => {
    expect(urgencyCounts(reorderFile.rows)).toEqual({ CRITICAL: 1, HIGH: 1, MEDIUM: 0, LOW: 1 });
    expect(filterUrgency(reorderFile.rows, ["HIGH"])).toHaveLength(1);
    expect(filterUrgency(reorderFile.rows, [])).toHaveLength(3);
  });
});

describe("material picker options + url selection", () => {
  it("narrows by plant and type", () => {
    expect(materialOptions(STOCK_ROWS, sel({ type: "ZSPN" })).map((o) => o.id)).toEqual(["M2"]);
    expect(materialOptions(STOCK_ROWS, sel({ plant: "compare" })).map((o) => o.id)).toEqual(["M1", "M2", "M3"]);
  });
  it("round-trips the URL and keeps defaults clean", () => {
    expect(serializeSelection(DEFAULT_SELECTION)).toBe("");
    const s = sel({ screen: "reorder", plant: "compare", type: "ZSPR", material: "M1" });
    expect(parseSelection(serializeSelection(s))).toEqual(s);
    expect(parseSelection("?plant=9&type=x&screen=nope")).toEqual(DEFAULT_SELECTION);
  });
});
