import { Boxes, Wallet } from "lucide-react";
import { useDataset } from "../../data/useDataset";
import { filterByScope, qtyByUom, sumValue } from "../../data/selectors";
import { fmtInrCompact, fmtInrFull, fmtQty, PLANT_NAME } from "../../data/format";
import type { PlantId } from "../../data/types";
import { plantsInScope, type Selection } from "../../state/selection";
import { ErrorState, LoadingChart, LoadingKpis, LoadingTable } from "../../components/States";
import { Kpi } from "../../components/Kpi";
import { KpiScopeNote } from "../../components/ScopeNotes";
import { StockSplit } from "./StockSplit";
import { Movement } from "./Movement";
import { KpiMonthly } from "./KpiMonthly";

function Loading() {
  return (
    <div className="stack">
      <LoadingKpis />
      <LoadingChart />
      <LoadingTable />
    </div>
  );
}

function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="section-title">{title}</h2>
      <p className="section-sub">{sub}</p>
    </div>
  );
}

export function HealthScreen({ selection }: { selection: Selection }) {
  const stock = useDataset("stock_current");
  const move = useDataset("slow_non_moving_obsolete");
  const kpi = useDataset("kpi_monthly");
  const plants = plantsInScope(selection);

  return (
    <div className="stack">
      <section className="stack" aria-label="Stock today">
        <SectionHead title="Stock today" sub="Quantity first, in each material's own unit of measure; value in rupees second." />
        {stock.status === "loading" ? <Loading /> : null}
        {stock.status === "error" ? <ErrorState what="stock_current.json" error={stock.error} onRetry={stock.retry} /> : null}
        {stock.status === "ready"
          ? plants.map((p) => <PlantStock key={p} plant={p} rows={filterByScope(stock.data.rows, selection).filter((r) => r.plant_id === p)} showHead={plants.length > 1} />)
          : null}
      </section>

      <section className="stack" aria-label="Slow-moving, non-moving and obsolete stock">
        <SectionHead title="Slow-moving, non-moving and obsolete" sub="Value tied up in each class and how long since the stock last moved." />
        {move.status === "loading" ? <LoadingTable /> : null}
        {move.status === "error" ? <ErrorState what="slow_non_moving_obsolete.json" error={move.error} onRetry={move.retry} /> : null}
        {move.status === "ready" ? (
          <Movement rows={filterByScope(move.data.rows, selection)} gapNote={move.data.note} />
        ) : null}
      </section>

      <section className="stack" aria-label="Monthly inventory KPIs">
        <SectionHead title="Monthly inventory KPIs" sub="Turnover, days of cover, stock-outs and availability, flagged when they got worse than the month before." />
        <KpiScopeNote s={selection} />
        {kpi.status === "loading" ? <Loading /> : null}
        {kpi.status === "error" ? <ErrorState what="kpi_monthly.json" error={kpi.error} onRetry={kpi.retry} /> : null}
        {kpi.status === "ready" ? <KpiMonthly rows={kpi.data.rows} plants={plants} trendRules={kpi.data.trend_rules} /> : null}
      </section>
    </div>
  );
}

function PlantStock({ plant, rows, showHead }: { plant: PlantId; rows: import("../../data/types").StockRow[]; showHead: boolean }) {
  const qty = qtyByUom(rows);
  const value = sumValue(rows);
  const short = rows.filter((r) => r.inventory_status !== "NORMAL").length;
  return (
    <div className="stack" style={{ gap: "var(--space-3)" }}>
      {showHead ? (
        <div className="plant-head">
          <span className={`dot ${plant === "HZL_DEMO_01" ? "dot--p1" : "dot--p2"}`} aria-hidden />
          <strong>{PLANT_NAME[plant]}</strong>
          <span className="muted">{plant}</span>
        </div>
      ) : null}
      <div className="grid grid--kpi">
        <Kpi
          hero
          icon={<Boxes size={16} aria-hidden />}
          label="Stock quantity"
          value={qty.length ? "" : "0"}
          sub={rows.length ? `${rows.length} stock lines` : "No stock lines in this selection"}
          foot={
            <span className="kpi__lines">
              {qty.map((q) => (
                <span key={q.uom} className="kpi__line">
                  <span>{q.uom}</span>
                  <span>{fmtQty(q.qty)}</span>
                </span>
              ))}
            </span>
          }
        />
        <Kpi icon={<Wallet size={16} aria-hidden />} label="Stock value" value={fmtInrCompact(value)} sub={fmtInrFull(value)} />
        <Kpi label="Lines below normal" value={fmtQty(short)} unit="lines" sub="Understock or critical shortage (stock_current status)" />
        <Kpi label="Materials" value={fmtQty(new Set(rows.map((r) => r.material_id)).size)} sub="Distinct materials in view" />
      </div>
      <StockSplit rows={rows} />
    </div>
  );
}
