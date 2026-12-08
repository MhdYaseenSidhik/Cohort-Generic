import { useMemo, useState } from "react";
import { useDataset } from "../../data/useDataset";
import { forecastMeanDaily, forecastOfMaterial, forecastUnits } from "../../data/dailySelectors";
import { fmtQty, PLANT_NAME } from "../../data/format";
import type { DatasetName, ForecastTotalRow, PlantId, ShutdownsFile } from "../../data/types";
import { forecastByUnit, shutdownDays } from "../../data/totalsSelectors";
import { uomOf, type UomMap } from "../../data/units";
import { inScope, type Selection } from "../../state/selection";
import { Await } from "../../components/Await";
import { LoadingChart, LoadingKpis } from "../../components/States";
import { UnitSwitch } from "../../components/UnitSwitch";
import { Notice } from "../../components/States";
import { PlantHead } from "../../components/Basis";
import { useUnit } from "../shared/useUnit";
import { ForecastCards } from "./ForecastCards";
import { ForecastChart } from "./ForecastChart";
import { plannedEvents, plannedMaintenance, ShutdownList } from "./ShutdownList";

export function PlantForecast({ plant, selection, totals, sh, uoms, showHead }: { plant: PlantId; selection: Selection; totals: ForecastTotalRow[]; sh: ShutdownsFile; uoms: UomMap; showHead: boolean }) {
  const f = useDataset(`forecast_daily_${plant}` as DatasetName & `forecast_daily_${PlantId}`);
  const cells = useMemo(() => forecastByUnit(totals, selection, plant, uoms), [totals, selection, plant, uoms]);
  return (
    <div className="stack" style={{ gap: "var(--space-4)" }}>
      {showHead ? <PlantHead plant={plant} name={PLANT_NAME[plant]} /> : null}
      <ForecastCards cells={cells} shutdown={shutdownDays(totals, plant)} />
      <Await states={[f]} what={`forecast_daily_${plant}.json`} loading={<div className="stack"><LoadingKpis n={1} /><LoadingChart /></div>}>
        {([daily]) => <Daily daily={daily} plant={plant} selection={selection} sh={sh} uoms={uoms} />}
      </Await>
    </div>
  );
}

function Daily({ daily, plant, selection, sh, uoms }: { daily: import("../../data/types").ForecastDaily; plant: PlantId; selection: Selection; sh: ShutdownsFile; uoms: UomMap }) {
  const one = useMemo(() => ({ ...selection, plant: (plant === "HZL_DEMO_01" ? "1" : "2") as Selection["plant"] }), [selection, plant]);
  const units = useMemo(() => forecastUnits(daily, one, uoms), [daily, one, uoms]);
  const [unit, setUnit] = useUnit(units);
  const mean = useMemo(() => forecastMeanDaily(daily, one, uoms, unit), [daily, one, uoms, unit]);
  const inScopeSeries = useMemo(() => daily.series.filter((x) => inScope(one, { plant_id: plant, ...x })), [daily, one, plant]);
  // The range band belongs to ONE material (bounds are never added): default to the selected / largest material.
  const ranked = useMemo(() => [...inScopeSeries].sort((a, b) => b.mean.reduce((x, y) => x + y, 0) - a.mean.reduce((x, y) => x + y, 0)), [inScopeSeries]);
  const [pick, setPick] = useState("");
  const chosen = ranked.find((x) => x.material_id === (selection.material || pick)) ?? ranked[0];
  const single = chosen ? forecastOfMaterial(daily, chosen.material_id) : null;
  const events = plannedEvents(sh, [plant], daily.start_date);
  const mCount = plannedMaintenance(sh, [plant], daily.start_date);
  const multi = inScopeSeries.length > 1;
  const caption = `Daily mean forecast in ${unit}, ${multi ? `all ${inScopeSeries.filter((x) => uomOf(uoms, x.material_id) === unit).length} materials in ${unit} added together` : "one material"}. Shaded = planned shutdown days; diamonds = days a planned maintenance requirement is due.`;

  return (
    <div className="stack" style={{ gap: "var(--space-4)" }}>
      {multi && units.length > 1 ? <div className="toolbar"><span className="field">Daily chart unit</span><UnitSwitch units={units} value={unit} onChange={setUnit} /></div> : null}
      <ForecastChart title={`${PLANT_NAME[plant]}: daily forecast${multi ? " of the selection" : ""}`} caption={caption} start={daily.start_date} mean={mean} low={multi ? undefined : single?.low} high={multi ? undefined : single?.high} flags={daily.shutdown_flags} maintenance={daily.planned_maintenance_qty} unit={unit} />
      {multi ? (
        <Notice>Range bands are drawn for one material at a time because the 10th and 90th percentile days of different materials cannot be added. Pick a material below to see its band.</Notice>
      ) : null}
      {multi && single ? (
        <ForecastChart
          title={`${PLANT_NAME[plant]}: ${single.material_id} with its range`}
          caption={`Daily forecast and 80% range band for one material, in ${uomOf(uoms, single.material_id)}. Total over the year ${fmtQty(single.mean.reduce((a, b) => a + b, 0))} ${uomOf(uoms, single.material_id)}.`}
          start={daily.start_date}
          mean={single.mean}
          low={single.low}
          high={single.high}
          flags={daily.shutdown_flags}
          maintenance={daily.planned_maintenance_qty}
          unit={uomOf(uoms, single.material_id)}
          actions={
            <label className="field">
              Material
              <select className="select" value={single.material_id} onChange={(e) => setPick(e.target.value)} aria-label={`Material for the ${PLANT_NAME[plant]} range chart`}>
                {ranked.map((m) => <option key={m.material_id} value={m.material_id}>{m.material_id} · {m.material_type} · {uomOf(uoms, m.material_id)}</option>)}
              </select>
            </label>
          }
        />
      ) : null}
      <ShutdownList events={events} maintenance={mCount} />
    </div>
  );
}
