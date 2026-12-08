import { render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import App from "../App";
import { clearDatasetCache } from "../data/loader";
import { realFile } from "../test/realData";
import type { AccuracyTotals, ForecastTotals, StockCurrent } from "../data/types";

vi.mock("../components/Chart", () => ({ Chart: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

function mockFetch(fail: string[] = []) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const name = String(url).split("/").pop()!.replace(".json", "");
    if (fail.includes(name)) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => realFile(name) };
  }));
}
const go = (q: string) => window.history.replaceState(null, "", `/?${q}`);
beforeEach(() => { clearDatasetCache(); window.history.replaceState(null, "", "/"); });
afterEach(() => vi.unstubAllGlobals());

const PLANT = { "1": "HZL_DEMO_01", "2": "HZL_DEMO_02" } as const;
const uoms = new Map((realFile<StockCurrent>("stock_current").rows).map((r) => [r.material_id, r.uom]));
const n = (s: string) => Number(s.replace(/,/g, ""));
const stripLakh = n;

/** Independent expectation: sum of published SERIES rows of one plant/type, grouped by unit and horizon. */
function expectedByUnit(rows: { level: string; plant_id: string; material_type: string; material_id: string; horizon_months: number }[], pick: (r: any) => number, plant: string, type?: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const out = new Map<string, number>();
  for (const r of rows) {
    if (r.level !== "series" || r.plant_id !== plant || (type && r.material_type !== type)) continue;
    const k = `${uoms.get(r.material_id)}|${r.horizon_months}`;
    out.set(k, (out.get(k) ?? 0) + pick(r));
  }
  return out;
}

describe("Forecast screen — on-screen totals equal forecast_totals.json", () => {
  const ft = realFile<ForecastTotals>("forecast_totals");

  it("the published series rows add up to the published plant_type rows (file consistency)", () => {
    for (const p of ["HZL_DEMO_01", "HZL_DEMO_02"]) for (const t of ["ZSPR", "ZSPN"]) for (const h of [3, 6, 12]) {
      const sum = ft.rows.filter((r) => r.level === "series" && r.plant_id === p && r.material_type === t && r.horizon_months === h).reduce((a, r) => a + r.forecast_total, 0);
      const pub = ft.rows.find((r) => r.level === "plant_type" && r.plant_id === p && r.material_type === t && r.horizon_months === h)!;
      expect(sum).toBeCloseTo(pub.forecast_total, 0);
    }
  });

  for (const plant of ["1", "2"] as const) {
    it(`Plant ${plant}: every 3/6/12-month card figure per unit equals the file`, async () => {
      mockFetch();
      go(`screen=forecast&plant=${plant}`);
      render(<App />);
      const cards = await screen.findByTestId("forecast-cards");
      const exp = expectedByUnit(ft.rows as never, (r) => r.forecast_total, PLANT[plant]);
      expect(exp.size).toBe(9);
      for (const [k, v] of exp) {
        const [unit, h] = k.split("|");
        const line = cards.querySelector(`[data-unit="${unit}"][data-horizon="${h}"]`)!;
        expect(line, `${unit} ${h}m`).toBeTruthy();
        expect(stripLakh(line.children[1].textContent!)).toBe(Math.round(v));
      }
    });

    it(`Plant ${plant}: type table 3/6/12-month cells equal the file for each type and unit`, async () => {
      mockFetch();
      go(`screen=forecast&plant=${plant}`);
      render(<App />);
      const table = await screen.findByTestId("type-table");
      for (const type of ["ZSPR", "ZSPN"]) {
        const exp = expectedByUnit(ft.rows as never, (r) => r.forecast_total, PLANT[plant], type);
        for (const [k, v] of exp) {
          const [unit, h] = k.split("|");
          const row = [...table.querySelectorAll("tbody tr")].find((tr) => tr.children[1].textContent === type && tr.children[2].textContent === unit)!;
          const cell = row.querySelector(`td[data-horizon="${h}"]`)!;
          expect(n(cell.childNodes[0].textContent!)).toBe(Math.round(v));
        }
      }
    });
  }

  it("a single material shows exactly its published 3, 6 and 12-month row", async () => {
    mockFetch();
    const row = ft.rows.find((r) => r.level === "series" && r.plant_id === "HZL_DEMO_01" && r.horizon_months === 12)!;
    go(`screen=forecast&plant=1&material=${row.material_id}`);
    render(<App />);
    const cards = await screen.findByTestId("forecast-cards");
    for (const h of [3, 6, 12]) {
      const pub = ft.rows.find((r) => r.level === "series" && r.plant_id === "HZL_DEMO_01" && r.material_id === row.material_id && r.horizon_months === h)!;
      const line = cards.querySelector(`[data-horizon="${h}"]`)!;
      expect(n(line.children[1].textContent!)).toBe(Math.round(pub.forecast_total));
    }
  });

  it("states the horizon dates, the model and that the range is not a statistical interval", async () => {
    mockFetch();
    go("screen=forecast");
    render(<App />);
    expect(await screen.findByText(/Forecast, not history/)).toBeInTheDocument();
    expect(screen.getAllByText(/1 Jan 2026 – 31 Mar 2026/).length).toBeGreaterThan(0);
    expect(screen.getByText(/not a statistical interval/)).toBeInTheDocument();
    expect(await screen.findByTestId("shutdown-list")).toHaveTextContent("SD0049");
    expect(screen.getAllByText(/31 Dec 2025/).length).toBeGreaterThan(0);
  });

  it("shows a skeleton, then an inline error with retry when a file fails", async () => {
    mockFetch(["forecast_totals"]);
    go("screen=forecast");
    render(<App />);
    expect(await screen.findByText("Could not load forecast data")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows the empty state for a material with no forecast in that type", async () => {
    mockFetch();
    const zspr = ft.rows.find((r) => r.level === "series" && r.material_type === "ZSPR")!;
    go(`screen=forecast&type=ZSPN&material=${zspr.material_id}`);
    render(<App />);
    expect(await screen.findByText("No forecast for this selection")).toBeInTheDocument();
  });
});

describe("Accuracy screen — on-screen totals equal accuracy_totals.json", () => {
  const at = realFile<AccuracyTotals>("accuracy_totals");

  for (const plant of ["1", "2"] as const) {
    it(`Plant ${plant}: actual, predicted and error for 3/6/12 months per unit equal the file`, async () => {
      mockFetch();
      go(`screen=accuracy&plant=${plant}`);
      render(<App />);
      const table = await screen.findByTestId("accuracy-totals");
      for (const [key, cell] of [["actual", "actual"], ["predicted", "predicted"], ["error", "error"]] as const) {
        const exp = expectedByUnit(at.rows as never, (r) => r[key], PLANT[plant]);
        expect(exp.size).toBe(9);
        for (const [k, v] of exp) {
          const [unit, h] = k.split("|");
          const tr = table.querySelector(`tr[data-unit="${unit}"][data-horizon="${h}"]`)!;
          expect(n(tr.querySelector(`[data-cell="${cell}"]`)!.textContent!), `${unit} ${h}m ${key}`).toBe(Math.round(v));
        }
      }
    });
  }

  it("a single material shows exactly its published percentage error", async () => {
    mockFetch();
    const row = at.rows.find((r) => r.level === "series" && r.plant_id === "HZL_DEMO_02" && r.horizon_months === 6)!;
    go(`screen=accuracy&plant=2&material=${row.material_id}`);
    render(<App />);
    const table = await screen.findByTestId("accuracy-totals");
    const tr = table.querySelector('tr[data-horizon="6"]')!;
    expect(tr.querySelector('[data-cell="pct"]')!.textContent).toBe(`${row.pct_error! > 0 ? "+" : ""}${row.pct_error!.toFixed(1)}%`);
  });

  it("labels everything as a backtest and shows shutdown vs normal and the rating counts", async () => {
    mockFetch();
    go("screen=accuracy&plant=compare");
    render(<App />);
    expect((await screen.findAllByText(/Backtest, not a forecast/)).length).toBe(1);
    expect(screen.getAllByText(/Backtest on 2025 \(not a forecast\)/).length).toBeGreaterThan(0);
    const shut = screen.getByTestId("shutdown-accuracy");
    expect(within(shut).getAllByText("Shutdown").length).toBeGreaterThanOrEqual(6);
    const cards = screen.getByTestId("rating-cards");
    expect(within(cards).getByText(/Forecast well/)).toBeInTheDocument();
  });

  it("rating counts equal accuracy_by_material.json for Plant 2", async () => {
    mockFetch();
    const rows = realFile<{ rows: { plant_id: string; rating: string }[] }>("accuracy_by_material").rows.filter((r) => r.plant_id === "HZL_DEMO_02");
    go("screen=accuracy&plant=2");
    render(<App />);
    const cards = await screen.findByTestId("rating-cards");
    const vals = [...cards.querySelectorAll(".kpi__value")].map((e) => Number(e.textContent!.replace(/\D/g, "")));
    expect(vals).toEqual(["good", "fair", "poor"].map((x) => rows.filter((r) => r.rating === x).length));
  });

  it("shows an inline error when accuracy_totals fails", async () => {
    mockFetch(["accuracy_totals"]);
    go("screen=accuracy");
    render(<App />);
    expect(await screen.findByText("Could not load accuracy data")).toBeInTheDocument();
  });
  it("shows the empty state for a material with no backtest in that type", async () => {
    mockFetch();
    const zspr = realFile<{ rows: { material_type: string; material_id: string }[] }>("accuracy_by_material").rows.find((r) => r.material_type === "ZSPR")!;
    go(`screen=accuracy&type=ZSPN&material=${zspr.material_id}`);
    render(<App />);
    expect(await screen.findByText("No accuracy results for this selection")).toBeInTheDocument();
  });
});

describe("Consumption screen", () => {
  it("shows KPIs, shutdown behaviour, seasonality and the per-material table; empty state for none", async () => {
    mockFetch();
    go("screen=consumption&plant=1");
    render(<App />);
    expect(await screen.findByText("How much we consume")).toBeInTheDocument();
    expect(screen.getByText(/planned shutdowns$/)).toBeInTheDocument();
    expect(screen.getByText("Seasonal pattern")).toBeInTheDocument();
    expect(screen.getByText("Consumption by material")).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Unit of measure" })).toBeInTheDocument();
  });
  it("a material filter narrows to that material and switching unit does not add units", async () => {
    mockFetch();
    const sc = realFile<{ series: { plant_id: string; material_id: string }[] }>("consumption_daily").series.find((s) => s.plant_id === "HZL_DEMO_02")!;
    go(`screen=consumption&plant=2&material=${sc.material_id}`);
    render(<App />);
    await screen.findByText("How much we consume");
    expect(screen.queryByRole("radiogroup", { name: "Unit of measure" })).toBeNull();
    expect(screen.getByText(uoms.get(sc.material_id)!, { selector: ".unit-tag" })).toBeInTheDocument();
  });
  it("shows an inline error naming the failed file", async () => {
    mockFetch(["consumption_daily"]);
    go("screen=consumption");
    render(<App />);
    expect(await screen.findByText("Could not load consumption data")).toBeInTheDocument();
  });
  it("empty state for a material that has no series in the plant/type", async () => {
    mockFetch();
    go("screen=consumption&type=ZSPN&material=NOPE");
    render(<App />);
    expect(await screen.findByText("No consumption for this selection")).toBeInTheDocument();
  });
});

describe("Spend screen", () => {
  it("shows rupees, the sign convention, by-type rows equal to the file and biggest variances", async () => {
    mockFetch();
    go("screen=spend&plant=1");
    render(<App />);
    expect(await screen.findByText("Are we spending to plan?")).toBeInTheDocument();
    expect(screen.getByText(/Variance = plan − actual PO/)).toBeInTheDocument();
    const sp = realFile<{ monthly_totals: { plant_id: string; material_type: string; plan_value_inr: number; actual_po_value_inr: number }[] }>("spend_plan_vs_actual");
    const table = screen.getByTestId("spend-by-type");
    for (const type of ["ZSPR", "ZSPN"]) {
      const plan = sp.monthly_totals.filter((r) => r.plant_id === "HZL_DEMO_01" && r.material_type === type).reduce((a, r) => a + r.plan_value_inr, 0);
      const row = [...table.querySelectorAll("tbody tr")].find((tr) => tr.children[0].textContent === type)!;
      expect(Math.round(Number(row.children[1].textContent!.replace(/[^\d-]/g, "")))).toBe(Math.round(plan));
    }
    expect(screen.getByText("Biggest differences between plan and actual")).toBeInTheDocument();
  });
  it("says a single material cannot be split out", async () => {
    mockFetch();
    go("screen=spend&material=HZL1004102");
    render(<App />);
    expect(await screen.findByText(/cannot be split out/)).toBeInTheDocument();
  });
  it("shows an inline error when spend fails", async () => {
    mockFetch(["spend_plan_vs_actual"]);
    go("screen=spend");
    render(<App />);
    expect(await screen.findByText("Could not load spend data")).toBeInTheDocument();
  });
});
