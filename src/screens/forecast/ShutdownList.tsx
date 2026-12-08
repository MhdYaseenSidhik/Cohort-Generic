import { Panel } from "../../components/Panel";
import { fmtDate, PLANT_NAME } from "../../data/format";
import type { ShutdownEvent, ShutdownsFile } from "../../data/types";

/** The planned 2026 shutdown windows and the count of 2026 maintenance orders, as published in shutdowns.json. */
export function plannedEvents(sh: ShutdownsFile, plants: string[], from: string): ShutdownEvent[] {
  return sh.shutdown_events.filter((e) => plants.includes(e.plant_id) && e.start_date >= from).sort((a, b) => a.start_date.localeCompare(b.start_date));
}
export function plannedMaintenance(sh: ShutdownsFile, plants: string[], from: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of sh.maintenance_orders) if (plants.includes(o[1]) && o[5] === "PLANNED" && o[2] >= from) out[o[1]] = (out[o[1]] ?? 0) + 1;
  return out;
}

export function ShutdownList({ events, maintenance }: { events: ShutdownEvent[]; maintenance: Record<string, number> }) {
  return (
    <Panel flush title="Planned shutdowns and maintenance in the forecast year" caption="From shutdowns.json (planned dates). The forecast model sees the shutdown calendar and the maintenance requirements already created.">
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Planned shutdowns in 2026">
        <table className="tbl" data-testid="shutdown-list">
          <thead><tr><th>Plant</th><th>Shutdown</th><th>From</th><th>To</th><th className="num">Days</th></tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.event_id}><td>{PLANT_NAME[e.plant_id]}</td><td>{e.event_id}</td><td>{fmtDate(e.start_date)}</td><td>{fmtDate(e.end_date)}</td><td className="num">{e.days}</td></tr>
            ))}
          </tbody>
          <tfoot>
            {Object.entries(maintenance).map(([p, n]) => (
              <tr key={p} className="total"><td>{PLANT_NAME[p]}</td><td colSpan={3}>Planned maintenance orders in the forecast year</td><td className="num">{n}</td></tr>
            ))}
          </tfoot>
        </table>
      </div>
    </Panel>
  );
}
