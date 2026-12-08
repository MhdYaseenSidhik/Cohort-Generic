import { useCallback } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import type { StockRow } from "../../data/types";
import { locationByType, splitByLocation, splitByType, type Split } from "../../data/selectors";
import { fmtInrCompact, fmtInrFull, fmtQty } from "../../data/format";
import { Chart, type ChartTheme } from "../../components/Chart";
import { DataTable } from "../../components/DataTable";
import { Panel } from "../../components/Panel";
import { EmptyState } from "../../components/States";

const UOMS = ["EA", "L", "SET"];

function columns(keyLabel: string, uoms: string[]): ColumnDef<Split>[] {
  return [
    { accessorKey: "key", header: keyLabel, cell: (c) => <strong>{c.getValue<string>()}</strong> },
    { accessorKey: "lines", header: "Lines", meta: { num: true } },
    ...uoms.map<ColumnDef<Split>>((u) => ({
      id: `q-${u}`,
      header: `Qty (${u})`,
      meta: { num: true },
      accessorFn: (r) => r.qty.find((q) => q.uom === u)?.qty ?? 0,
      cell: (c) => (c.getValue<number>() ? fmtQty(c.getValue<number>()) : <span className="faint">–</span>),
    })),
    {
      accessorKey: "value_inr",
      header: "Value (₹)",
      meta: { num: true },
      cell: (c) => fmtInrFull(c.getValue<number>()),
    },
  ];
}

export function StockSplit({ rows }: { rows: StockRow[] }) {
  const byType = splitByType(rows);
  const byLoc = splitByLocation(rows);
  const lt = locationByType(rows);

  const build = useCallback(
    (t: ChartTheme) => {
      const color = (type: string) => (type === "ZSPR" ? t.palette[0] : t.palette[2]);
      return {
        grid: { left: 8, right: 16, top: 32, bottom: 8, containLabel: true },
        legend: { top: 0, left: 0, textStyle: { color: t.muted } },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          backgroundColor: t.surface,
          borderColor: t.border,
          textStyle: { color: t.text },
          valueFormatter: (v: number) => fmtInrFull(v),
        },
        xAxis: { type: "category", data: lt.locations, axisLabel: { color: t.muted }, axisLine: { lineStyle: { color: t.border } } },
        yAxis: {
          type: "value",
          name: "Stock value (₹)",
          nameTextStyle: { color: t.muted, align: "left" },
          axisLabel: { color: t.muted, formatter: (v: number) => fmtInrCompact(v).replace("₹ ", "") },
          splitLine: { lineStyle: { color: t.grid } },
        },
        series: lt.types.map((type) => ({
          name: type,
          type: "bar",
          stack: "value",
          barMaxWidth: 48,
          itemStyle: { color: color(type) },
          data: lt.locations.map((l) => lt.value[type][l]),
        })),
      };
    },
    [lt],
  );

  if (!rows.length)
    return (
      <Panel title="Stock split">
        <EmptyState title="No stock lines for this selection">Choose a different material or clear the filters.</EmptyState>
      </Panel>
    );
  const uoms = UOMS.filter((u) => rows.some((r) => r.uom === u));
  return (
    <div className="grid grid--split">
      <Panel title="Stock value by storage location" caption="Stacked by material type. Rupees only, so the bars can be added; quantities are in the tables.">
        <Chart build={build} label={`Stock value by storage location, stacked by material type: ${lt.locations.join(", ")}`} />
      </Panel>
      <Panel title="Quantity and value by split" caption="Quantities are shown per unit of measure — different units are never added." flush>
        <DataTable data={byType} columns={columns("Material type", uoms)} label="Stock by material type" empty={null} rowKey={(r) => `t-${r.key}`} pageSize={10} />
        <DataTable data={byLoc} columns={columns("Storage location", uoms)} label="Stock by storage location" empty={null} rowKey={(r) => `l-${r.key}`} pageSize={10} />
      </Panel>
    </div>
  );
}
