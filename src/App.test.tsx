import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { vi } from "vitest";
import App from "./App";
import { clearDatasetCache } from "./data/loader";
import { FILES } from "./test/fixtures";

// ECharts needs a canvas; the render tests only check the DOM around it.
vi.mock("./components/Chart", () => ({ Chart: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

function mockFetch(fail: string[] = []) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const name = String(url).split("/").pop()!.replace(".json", "");
    if (fail.includes(name)) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => FILES[name] };
  }));
}

beforeEach(() => {
  clearDatasetCache();
  window.history.replaceState(null, "", "/");
});
afterEach(() => vi.unstubAllGlobals());

describe("Inventory health screen", () => {
  it("shows stock, movement classes, KPI flags, as-of date and disclaimer", async () => {
    mockFetch();
    render(<App />);
    expect(await screen.findByText("Stock quantity")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Inventory health" })).toBeInTheDocument();
    expect((await screen.findAllByText(/Worsening: Days of cover/)).length).toBeGreaterThan(0);
    expect(screen.getByText("No slow-moving materials")).toBeInTheDocument();
    expect(await screen.findByText(/Simulated demo data \(fixture\)\./)).toBeInTheDocument();
    expect(screen.getAllByText(/31 Dec 2025/).length).toBeGreaterThan(0);
  });
  it("shows an inline error with retry when a file fails", async () => {
    mockFetch(["kpi_monthly"]);
    render(<App />);
    expect(await screen.findByText(/Could not load kpi_monthly.json/)).toBeInTheDocument();
    expect(screen.getByText("Stock quantity")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
  it("shared selection: Compare shows both plants and writes the URL", async () => {
    mockFetch();
    render(<App />);
    await screen.findByText("Stock quantity");
    await act(async () => fireEvent.click(screen.getByRole("radio", { name: "Compare" })));
    expect(window.location.search).toContain("plant=compare");
    expect((await screen.findAllByText("Plant 2")).length).toBeGreaterThan(0);
  });
  it("shows the empty state for a material with no stock in the type", async () => {
    mockFetch();
    window.history.replaceState(null, "", "/?type=ZSPN&material=M1");
    render(<App />);
    expect(await screen.findByText("No stock lines for this selection")).toBeInTheDocument();
  });
});

describe("Reorder screen", () => {
  it("lists urgency, order quantity, cost and reason, most urgent first", async () => {
    mockFetch();
    window.history.replaceState(null, "", "/?screen=reorder");
    render(<App />);
    const table = await screen.findByRole("region", { name: "Reorder list" });
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]).getByText("Critical")).toBeInTheDocument();
    expect(within(rows[1]).getByText("₹ 4,900")).toBeInTheDocument();
    expect(within(rows[1]).getByText("cover shorter than lead time")).toBeInTheDocument();
    expect(within(table).getByText("Order qty")).toBeInTheDocument();
  });
  it("filters by urgency card and expands a row", async () => {
    mockFetch();
    window.history.replaceState(null, "", "/?screen=reorder");
    render(<App />);
    await screen.findByRole("region", { name: "Reorder list" });
    fireEvent.click(screen.getByRole("button", { name: /Low urgency/ }));
    await waitFor(() => expect(screen.getByText(/Reorder list \(1 of 2\)/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Show details for/ }));
    expect(screen.getByText("Order quantity basis")).toBeInTheDocument();
  });
  it("shows the empty state with a clear action", async () => {
    mockFetch();
    window.history.replaceState(null, "", "/?screen=reorder&plant=2&type=ZSPN");
    render(<App />);
    expect(await screen.findByText("Nothing to reorder for this selection")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });
  it("shows an error state when the file fails", async () => {
    mockFetch(["reorder_list"]);
    window.history.replaceState(null, "", "/?screen=reorder");
    render(<App />);
    expect(await screen.findByText(/Could not load reorder_list.json/)).toBeInTheDocument();
  });
});
