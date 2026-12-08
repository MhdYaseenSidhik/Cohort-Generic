import { render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import App from "../App";
import { clearDatasetCache } from "../data/loader";
import { fmtInrCompact, fmtInrFull, fmtQty } from "../data/format";
import { mockRealFetch, readData } from "./data";

// ECharts needs a canvas; the DOM around the chart is what these tests read.
vi.mock("../components/Chart", () => ({ Chart: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

type Stock = { plant_id: string; material_type: string; material_id: string; value_inr: number; available_qty: number; uom: string; inventory_status: string; description: string };
type Reorder = Stock & { urgency: string; suggested_qty: number; estimated_cost_inr: number; reason: string };

const stock = readData<{ rows: Stock[] }>("stock_current").rows;
const reorder = readData<{ rows: Reorder[] }>("reorder_list").rows;

const PLANT_ID = { "1": "HZL_DEMO_01", "2": "HZL_DEMO_02" } as const;
const kpi = (label: string) => screen.getAllByText(label).map((e) => e.closest(".kpi") as HTMLElement);

beforeEach(() => {
  clearDatasetCache();
  mockRealFetch();
});
afterEach(() => vi.unstubAllGlobals());

const open = (search: string) => {
  window.history.replaceState(null, "", `/${search}`);
  return render(<App />);
};

describe("figures on screen equal public/data values", () => {
  for (const plant of ["1", "2"] as const) {
    for (const type of ["ZSPR", "ZSPN"] as const) {
      it(`Inventory health, Plant ${plant} ${type}: stock value, materials and quantity per unit`, async () => {
        open(`?plant=${plant}&type=${type}`);
        const rows = stock.filter((r) => r.plant_id === PLANT_ID[plant] && r.material_type === type);
        const value = rows.reduce((t, r) => t + r.value_inr, 0);
        await screen.findByText("Stock quantity");
        const [card] = kpi("Stock value");
        expect(within(card).getByText(fmtInrCompact(value))).toBeInTheDocument();
        expect(within(card).getByText(fmtInrFull(value))).toBeInTheDocument();
        const [mat] = kpi("Materials");
        expect(within(mat).getByText(fmtQty(new Set(rows.map((r) => r.material_id)).size))).toBeInTheDocument();
        const [qty] = kpi("Stock quantity");
        for (const uom of new Set(rows.map((r) => r.uom))) {
          const q = rows.filter((r) => r.uom === uom).reduce((t, r) => t + r.available_qty, 0);
          expect(within(qty).getByText(fmtQty(q))).toBeInTheDocument();
        }
      });
    }
  }

  it("Inventory health, single material: shows exactly that material's value", async () => {
    const m = stock.find((r) => r.plant_id === "HZL_DEMO_01" && r.material_type === "ZSPR")!;
    open(`?plant=1&type=ZSPR&material=${m.material_id}`);
    await screen.findByText("Stock quantity");
    const [card] = kpi("Stock value");
    expect(within(card).getByText(fmtInrFull(m.value_inr))).toBeInTheDocument();
    const [qty] = kpi("Stock quantity");
    expect(within(qty).getByText(fmtQty(m.available_qty))).toBeInTheDocument();
    const [mat] = kpi("Materials");
    expect(within(mat).getByText("1")).toBeInTheDocument();
  });

  it("Inventory health, Compare: each plant shows its own value", async () => {
    open("?plant=compare");
    await screen.findAllByText("Stock quantity");
    const cards = kpi("Stock value");
    expect(cards).toHaveLength(2);
    ["HZL_DEMO_01", "HZL_DEMO_02"].forEach((p, i) => {
      const v = stock.filter((r) => r.plant_id === p).reduce((t, r) => t + r.value_inr, 0);
      expect(within(cards[i]).getByText(fmtInrFull(v))).toBeInTheDocument();
    });
  });

  for (const plant of ["1", "2"] as const) {
    it(`Reorder, Plant ${plant}: count, per-urgency counts and total cost match reorder_list.json`, async () => {
      open(`?screen=reorder&plant=${plant}`);
      const rows = reorder.filter((r) => r.plant_id === PLANT_ID[plant]);
      await screen.findByText("Materials to reorder");
      const [hero] = kpi("Materials to reorder");
      expect(within(hero).getByText(fmtQty(rows.length))).toBeInTheDocument();
      for (const [u, label] of [["CRITICAL", "Critical"], ["HIGH", "High"], ["MEDIUM", "Medium"], ["LOW", "Low"]] as const) {
        const [c] = kpi(`${label} urgency`);
        expect(within(c).getByText(fmtQty(rows.filter((r) => r.urgency === u).length))).toBeInTheDocument();
      }
      const cost = rows.reduce((t, r) => t + r.estimated_cost_inr, 0);
      expect(screen.getByText(new RegExp(`Estimated cost of the lines shown: ${fmtInrCompact(cost).replace(/[₹.]/g, "\\$&")}`))).toBeInTheDocument();
    });
  }

  it("Reorder, single material: the row shows the published order quantity, cost and reason", async () => {
    const r = reorder.find((x) => x.plant_id === "HZL_DEMO_01")!;
    open(`?screen=reorder&plant=1&material=${r.material_id}`);
    // The material code also appears in the filter bar, so wait for the table row itself.
    const row = await waitFor(() => {
      const found = screen.getAllByText(r.material_id).map((e) => e.closest("tr")).find(Boolean);
      expect(found).toBeTruthy();
      return found as HTMLElement;
    });
    expect(within(row).getByText(fmtInrFull(r.estimated_cost_inr))).toBeInTheDocument();
    expect(within(row).getByText(r.reason)).toBeInTheDocument();
    expect(within(row).getAllByText(fmtQty(r.suggested_qty)).length).toBeGreaterThan(0);
  });
});
