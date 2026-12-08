import { DEFAULT_SELECTION, inScope, parseSelection, plantsInScope, scopeLevel, serializeSelection, type Selection } from "./selection";

const sel = (o: Partial<Selection>): Selection => ({ ...DEFAULT_SELECTION, ...o });

describe("selection", () => {
  it("round-trips every new screen, plant, type and material through the URL", () => {
    for (const screen of ["consumption", "forecast", "accuracy", "spend"] as const) {
      const s = sel({ screen, plant: "compare", type: "ZSPN", material: "HZL1" });
      expect(parseSelection(serializeSelection(s))).toEqual(s);
    }
  });
  it("falls back to defaults for unknown values", () => {
    expect(parseSelection("?screen=nope&plant=9&type=XX")).toEqual(DEFAULT_SELECTION);
  });
  it("plantsInScope: one plant or both", () => {
    expect(plantsInScope(sel({ plant: "2" }))).toEqual(["HZL_DEMO_02"]);
    expect(plantsInScope(sel({ plant: "compare" }))).toEqual(["HZL_DEMO_01", "HZL_DEMO_02"]);
  });
  it("inScope applies plant, type and single material together", () => {
    const r = { plant_id: "HZL_DEMO_01" as const, material_type: "ZSPR", material_id: "A" };
    expect(inScope(sel({}), r)).toBe(true);
    expect(inScope(sel({ plant: "2" }), r)).toBe(false);
    expect(inScope(sel({ type: "ZSPN" }), r)).toBe(false);
    expect(inScope(sel({ material: "B" }), r)).toBe(false);
    expect(inScope(sel({ plant: "compare", type: "ZSPR", material: "A" }), r)).toBe(true);
  });
  it("scopeLevel picks the published aggregate level", () => {
    expect(scopeLevel(sel({}))).toBe("plant");
    expect(scopeLevel(sel({ type: "ZSPR" }))).toBe("plant_type");
    expect(scopeLevel(sel({ material: "A" }))).toBe("series");
  });
});
