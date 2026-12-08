import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import App from "../App";
import { clearDatasetCache } from "../data/loader";
import { dataFiles, mockRealFetch, readData, walk } from "./data";

vi.mock("../components/Chart", () => ({ Chart: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const ROW_FILES = ["stock_current", "reorder_list", "slow_non_moving_obsolete"];
const ALLOWED = new Set(["ZSPR", "ZSPN"]);

describe("published data is in scope", () => {
  it("every dataset parses and the manifest lists only ZSPR and ZSPN", () => {
    for (const f of dataFiles()) expect(() => readData(f.replace(".json", ""))).not.toThrow();
    const m = readData("manifest");
    expect([...m.materialTypes].sort()).toEqual(["ZSPN", "ZSPR"]);
    expect([...m.plants].sort()).toEqual(["HZL_DEMO_01", "HZL_DEMO_02"]);
  });

  it("no material_type outside ZSPR/ZSPN appears in any published file", () => {
    for (const f of dataFiles()) {
      for (const o of walk(readData(f.replace(".json", "")))) {
        // "ALL" is the published all-types aggregate row, not another material type.
        if (typeof o.material_type === "string" && o.material_type !== "ALL") expect(ALLOWED.has(o.material_type), `${f}: ${o.material_type}`).toBe(true);
      }
    }
  });

  it("only the two plants appear in the row files", () => {
    for (const f of ROW_FILES)
      for (const r of readData(f).rows) expect(["HZL_DEMO_01", "HZL_DEMO_02"]).toContain(r.plant_id);
  });

  it("no material group field or value is published (the manifest SQL mentions the join, data rows do not)", () => {
    for (const f of dataFiles()) {
      if (f === "manifest.json") continue;
      for (const o of walk(readData(f.replace(".json", "")))) {
        for (const k of Object.keys(o)) expect(/material_?group|matl_?group/i.test(k), `${f}: key ${k}`).toBe(false);
      }
    }
  });
});

describe("no material group or other material type reaches the screen", () => {
  beforeEach(() => {
    clearDatasetCache();
    mockRealFetch();
  });
  afterEach(() => vi.unstubAllGlobals());

  for (const search of ["", "?screen=reorder", "?plant=compare", "?screen=reorder&plant=compare"]) {
    it(`screen ${search || "(default)"} shows no material group text and only ZSPR/ZSPN type codes`, async () => {
      window.history.replaceState(null, "", `/${search}`);
      const { container } = render(<App />);
      await screen.findAllByText(/Stock quantity|Materials to reorder/);
      await screen.findAllByText(/Monthly inventory KPIs|Reorder list/);
      // The footer states "Material group is not used anywhere" - that disclaimer is allowed, group data is not.
      const text = (container.textContent ?? "").replace(/Material group is not used anywhere\./g, "");
      expect(/material group|matl group/i.test(text)).toBe(false);
      const types = new Set(text.match(/\bZ[A-Z]{3}\b/g) ?? []);
      for (const t of types) expect(ALLOWED.has(t), `unexpected type ${t}`).toBe(true);
    });
  }

  it("the material type filter offers only All, ZSPR and ZSPN", async () => {
    window.history.replaceState(null, "", "/");
    render(<App />);
    const group = await screen.findByRole("radiogroup", { name: "Material type" });
    expect(Array.from(group.querySelectorAll("[role=radio]")).map((b) => b.textContent?.trim())).toEqual(["All", "ZSPR", "ZSPN"]);
  });
});
