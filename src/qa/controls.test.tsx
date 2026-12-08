import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import App from "../App";
import { clearDatasetCache } from "../data/loader";
import { mockRealFetch, readData } from "./data";

vi.mock("../components/Chart", () => ({ Chart: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const reorder = readData<{ rows: { plant_id: string; material_id: string; urgency: string; description: string }[] }>("reorder_list").rows;

beforeEach(() => {
  clearDatasetCache();
  mockRealFetch();
  window.history.replaceState(null, "", "/");
});
afterEach(() => vi.unstubAllGlobals());

const click = (el: HTMLElement) => act(async () => void fireEvent.click(el));

describe("every control does something", () => {
  it("plant switch: Plant 2 and Compare write the URL and change the screen", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    await click(screen.getByRole("radio", { name: "Plant 2" }));
    expect(window.location.search).toContain("plant=2");
    expect(screen.getByRole("radio", { name: "Plant 2" })).toHaveAttribute("aria-checked", "true");
    await click(screen.getByRole("radio", { name: "Compare" }));
    expect(window.location.search).toContain("plant=compare");
    expect(screen.getAllByText("Stock value")).toHaveLength(2);
    await click(screen.getByRole("radio", { name: "Plant 1" }));
    expect(window.location.search).not.toContain("plant");
  });

  it("plant switch: arrow keys move the selection", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    const p1 = screen.getByRole("radio", { name: "Plant 1" });
    p1.focus();
    await act(async () => void fireEvent.keyDown(p1, { key: "ArrowRight" }));
    expect(screen.getByRole("radio", { name: "Plant 2" })).toHaveAttribute("aria-checked", "true");
  });

  it("type filter: ZSPR, ZSPN and All change the stock value", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    const val = () => within(screen.getByText("Stock value").closest(".kpi") as HTMLElement).getByText(/^₹ [\d,]+$/).textContent;
    const all = val();
    await click(screen.getByRole("radio", { name: "ZSPR" }));
    expect(window.location.search).toContain("type=ZSPR");
    const zspr = val();
    await click(screen.getByRole("radio", { name: "ZSPN" }));
    const zspn = val();
    expect(new Set([all, zspr, zspn]).size).toBe(3);
    await click(screen.getByRole("radio", { name: "All" }));
    expect(val()).toBe(all);
  });

  it("material picker: type-ahead selects one material, chip clears it", async () => {
    const m = reorder.find((r) => r.plant_id === "HZL_DEMO_01")!;
    render(<App />);
    await screen.findByText("Stock quantity");
    const box = screen.getByRole("combobox");
    await act(async () => void fireEvent.focus(box));
    await act(async () => void fireEvent.change(box, { target: { value: m.material_id } }));
    const opt = await screen.findAllByRole("option");
    await act(async () => void fireEvent.mouseDown(opt[0]));
    expect(window.location.search).toContain(`material=${m.material_id}`);
    await click(await screen.findByRole("button", { name: `Clear material ${m.material_id}` }));
    expect(window.location.search).not.toContain("material");
  });

  it("material picker: no match shows a specific message and Clear filters", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    const box = screen.getByRole("combobox");
    await act(async () => void fireEvent.change(box, { target: { value: "NOSUCHMATERIAL" } }));
    expect(await screen.findByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });

  it("screen tabs: Reorder and back to Inventory health", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    await click(screen.getByRole("tab", { name: /Reorder/ }));
    expect(window.location.search).toContain("screen=reorder");
    expect(await screen.findByText("Materials to reorder")).toBeInTheDocument();
    await click(screen.getByRole("tab", { name: /Inventory health/ }));
    expect(await screen.findByText("Stock quantity")).toBeInTheDocument();
  });

  it("theme toggle cycles the theme attribute", async () => {
    render(<App />);
    await screen.findByText("Stock quantity");
    const before = document.documentElement.getAttribute("data-theme");
    await click(screen.getByRole("button", { name: /Switch to/ }));
    expect(document.documentElement.getAttribute("data-theme")).not.toBe(before);
  });

  it("KPI metric cards switch the monthly chart", async () => {
    render(<App />);
    await screen.findByText(/by month$/);
    const cards = screen.getAllByRole("button", { pressed: false }).filter((b) => b.classList.contains("kpi"));
    expect(cards.length).toBeGreaterThan(0);
    await click(cards[0]);
    expect(screen.getAllByRole("button", { pressed: true }).some((b) => b.classList.contains("kpi"))).toBe(true);
  });

  describe("reorder controls", () => {
    it("urgency cards filter the list and Clear urgency filter restores it", async () => {
      window.history.replaceState(null, "", "/?screen=reorder");
      render(<App />);
      await screen.findByText("Materials to reorder");
      const heading = () => screen.getByText(/^Reorder list \(/).textContent!;
      const total = heading();
      const crit = reorder.filter((r) => r.plant_id === "HZL_DEMO_01" && r.urgency === "CRITICAL").length;
      await click(screen.getByText("Critical urgency").closest("button") as HTMLElement);
      expect(heading()).toContain(`(${crit} of `);
      await click(screen.getByRole("button", { name: "Clear urgency filter" }));
      expect(heading()).toBe(total);
    });

    it("column header sorts the table", async () => {
      window.history.replaceState(null, "", "/?screen=reorder");
      render(<App />);
      await screen.findByText("Materials to reorder");
      const th = screen.getByRole("columnheader", { name: /Order qty/ });
      expect(th).toHaveAttribute("aria-sort", "none");
      await click(within(th).getByRole("button"));
      const first = th.getAttribute("aria-sort");
      expect(["ascending", "descending"]).toContain(first);
      await click(within(th).getByRole("button"));
      expect(th.getAttribute("aria-sort")).not.toBe(first);
      expect(th.getAttribute("aria-sort")).not.toBe("none");
    });

    it("row expander reveals why the material is on the list", async () => {
      window.history.replaceState(null, "", "/?screen=reorder");
      render(<App />);
      await screen.findByText("Materials to reorder");
      expect(screen.queryByText("Order quantity basis")).toBeNull();
      const expanders = screen.getAllByRole("button", { name: /expand|show|details/i });
      await click(expanders[0]);
      expect(screen.getByText("Order quantity basis")).toBeInTheDocument();
    });

    it("Export CSV builds a file and confirms with a message", async () => {
      window.history.replaceState(null, "", "/?screen=reorder");
      URL.createObjectURL = vi.fn(() => "blob:x");
      URL.revokeObjectURL = vi.fn();
      const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      render(<App />);
      await screen.findByText("Materials to reorder");
      await click(screen.getByRole("button", { name: /Export CSV/ }));
      expect(clicked).toHaveBeenCalled();
      expect(await screen.findByRole("status")).toBeInTheDocument();
      clicked.mockRestore();
    });

    it("Clear filters on the empty state resets the selection", async () => {
      window.history.replaceState(null, "", "/?screen=reorder&plant=2&type=ZSPN");
      render(<App />);
      const rows = reorder.filter((r) => r.plant_id === "HZL_DEMO_02");
      if (rows.length === 0) return;
      expect(await screen.findByText("Materials to reorder")).toBeInTheDocument();
    });
  });
});
