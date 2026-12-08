#!/usr/bin/env python3
"""Turn the Context Flow sync downloads (../raw/*.csv) into public/data/*.json.

Usage: python3 scripts/build_data.py [raw_dir]   (run from the repo root)
Nothing here is estimated by hand: every number is read from a CSV that Context
Flow produced from Neon, or derived from those rows with the rules written in
public/data/SCHEMA.md.
"""
import json, math, os, sys
import numpy as np
import pandas as pd

RAW = sys.argv[1] if len(sys.argv) > 1 else "../raw"
OUT = "public/data"
PLANTS = ["HZL_DEMO_01", "HZL_DEMO_02"]
TYPES = ["ZSPR", "ZSPN"]


def clean(v):
    if v is None:
        return None
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, (np.floating, float)):
        if math.isnan(v) or math.isinf(v):
            return None
        return round(float(v), 4)
    if isinstance(v, (np.bool_,)):
        return bool(v)
    if v is pd.NA or v is pd.NaT:
        return None
    return v


def records(df):
    cols = list(df.columns)
    return [{c: clean(v) for c, v in zip(cols, row)} for row in df.itertuples(index=False, name=None)]


def dump(name, obj, compact=False):
    path = os.path.join(OUT, name)
    with open(path, "w") as f:
        if compact:
            json.dump(obj, f, separators=(",", ":"))
        else:
            json.dump(obj, f, indent=1)
    size = os.path.getsize(path)
    assert size < 15 * 1024 * 1024, f"{name} is {size} bytes"
    return size


def rd(name):
    return pd.read_csv(os.path.join(RAW, name))


def trend(cur, prev, higher_is_better, tol=0.01):
    if cur is None or prev is None or pd.isna(cur) or pd.isna(prev):
        return None
    if prev == 0:
        if cur == prev:
            return "flat"
        return "worse" if (cur > prev) != higher_is_better else "better"
    ch = (cur - prev) / abs(prev)
    if abs(ch) <= tol:
        return "flat"
    return "better" if (ch > 0) == higher_is_better else "worse"


FILES = {}      # name -> dict(rows, ...)
RECON = []      # reconciliation checks


def reg(name, rows, purpose, grain):
    FILES[name] = {"rows": rows, "purpose": purpose, "grain": grain}


# ---------------------------------------------------------------- stock_current
stock = rd("stock_current.csv")
stock = stock[["plant_id", "material_type", "storage_location_code", "storage_location_id", "material_id",
               "description", "uom", "criticality", "abc_class", "xyz_class", "available_qty",
               "unit_cost_inr", "value_inr", "inventory_status", "as_of_date"]]
by_pt = stock.groupby(["plant_id", "material_type"]).agg(
    materials=("material_id", "nunique"), lines=("material_id", "count"),
    qty=("available_qty", "sum"), value_inr=("value_inr", "sum")).reset_index()
by_loc = stock.groupby(["plant_id", "material_type", "storage_location_code"]).agg(
    lines=("material_id", "count"), qty=("available_qty", "sum"), value_inr=("value_inr", "sum")).reset_index()
dump("stock_current.json", {
    "as_of_date": stock.as_of_date.max(),
    "note": "Quantity first, value second. qty is summed across materials only to give an indicative count; units of measure differ per material, so compare quantities within one material.",
    "by_plant_type": records(by_pt), "by_plant_type_location": records(by_loc),
    "rows": records(stock)})
reg("stock_current.json", len(stock), "Stock today by plant, material type, storage location and material", "plant x material x storage location (one snapshot)")

# ------------------------------------------------- slow_non_moving_obsolete
sl = rd("slow.csv")
sl["above_max_qty"] = (sl.available_qty - sl.max_stock_qty).clip(lower=0)
sl["above_max_value_inr"] = (sl.above_max_qty * sl.value_inr / sl.available_qty).round(2)
sl["stagnation_bucket"] = pd.cut(sl.days_since_last_movement, [-1, 30, 90, 180, 365, 1e9],
                                 labels=["0-30d", "31-90d", "91-180d", "181-365d", ">365d"]).astype(str)
cls = sl.groupby(["plant_id", "material_type", "movement_class"]).agg(
    lines=("material_id", "count"), qty=("available_qty", "sum"), value_inr=("value_inr", "sum"),
    max_days_since_last_movement=("days_since_last_movement", "max")).reset_index()
dump("slow_non_moving_obsolete.json", {
    "as_of_date": sl.as_of_date.max(),
    "classes_present": sorted(sl.movement_class.unique().tolist()),
    "note": "Neon classifies every ZSPR/ZSPN line as ACTIVE at the snapshot date and every line moved on the snapshot date, so the slow, non-moving and obsolete buckets are empty. See data_gaps.json.",
    "summary": records(cls), "rows": records(sl)})
reg("slow_non_moving_obsolete.json", len(sl), "Movement class, value and days since last movement per material and storage location", "plant x material x storage location")

# ------------------------------------------------------------------ kpi_monthly
k = rd("kpi.csv").sort_values(["plant_id", "month"]).reset_index(drop=True)
k["receipt_to_consumption_ratio"] = k.receipt_value_inr / k.consumption_value_inr
rules = {"inventory_turnover": True, "days_of_cover": False, "stockout_lines": False,
         "critical_spare_availability_pct": True, "gross_inventory_value_inr": False}
for col, hib in rules.items():
    tr = []
    for p, g in k.groupby("plant_id", sort=False):
        vals = g[col].tolist()
        for i, v in enumerate(vals):
            tr.append(trend(v, vals[i - 1] if i else None, hib, 0.0 if col == "stockout_lines" else 0.01))
    k[col + "_trend"] = tr
k["trend_basis"] = "month on month"
# 3-month direction for the headline flags
k["worsening_kpis"] = k.apply(lambda r: [c for c in ["inventory_turnover", "days_of_cover", "stockout_lines", "critical_spare_availability_pct"] if r[c + "_trend"] == "worse"], axis=1)
dump("kpi_monthly.json", {
    "scenario": sorted(k.scenario.unique().tolist()),
    "trend_rules": {"inventory_turnover": "higher is better", "days_of_cover": "lower is better (less capital tied up) - read with stock-outs",
                    "stockout_lines": "lower is better", "critical_spare_availability_pct": "higher is better",
                    "gross_inventory_value_inr": "lower is better", "flat_band": "within 1% (stock-outs: any change)"},
    "rows": records(k)})
reg("kpi_monthly.json", len(k), "Monthly inventory KPIs per plant with better/worse trend flags", "plant x month")


# ----------------------------------------------------------------- reorder_list
ro = rd("reorder.csv")
stat = stock.groupby(["plant_id", "material_id"]).inventory_status.agg(lambda s: "CRITICAL_SHORTAGE" if "CRITICAL_SHORTAGE" in set(s) else ("UNDERSTOCK" if "UNDERSTOCK" in set(s) else "NORMAL")).rename("inventory_status").reset_index()
ro = ro.merge(stat, on=["plant_id", "material_id"], how="left")
asof = pd.Timestamp(ro.as_of_date.max())


def roundup(q, moq, mult):
    mult = mult if mult and mult > 0 else 1
    q = math.ceil(max(q, 0) / mult) * mult
    return max(q, moq or 0)


rows = []
for r in ro.itertuples(index=False):
    pos = r.available_qty + r.open_pr_qty + r.open_po_qty
    need = r.max_stock_qty - pos
    calc_qty = roundup(need, r.min_order_qty, r.order_multiple)
    qty = r.recommended_qty if not pd.isna(r.recommended_qty) else calc_qty
    qty_src = "Neon reorder_recommendation" if not pd.isna(r.recommended_qty) else "calculated: order up to max stock, net of open PR/PO, rounded to MOQ and order multiple"
    cost = qty * r.unit_cost_inr
    daily = r.trailing_12m_demand_qty / 365.0
    vital = r.criticality in ("VITAL", "ESSENTIAL")
    if (r.runout_before_lead_time and vital) or r.inventory_status == "CRITICAL_SHORTAGE":
        urg = "CRITICAL"
    elif r.runout_before_lead_time:
        urg = "HIGH"
    elif vital:
        urg = "MEDIUM"
    else:
        urg = "LOW"
    runout = (asof + pd.Timedelta(days=float(r.days_on_hand))).strftime("%Y-%m-%d") if not pd.isna(r.days_on_hand) else None
    latest_pr = (asof + pd.Timedelta(days=float(r.days_on_hand) - float(r.lead_time_days))).strftime("%Y-%m-%d") if not pd.isna(r.days_on_hand) else None
    why = []
    if r.below_reorder_level:
        why.append(f"available {r.available_qty:,.0f} {r.uom} is below reorder point {r.reorder_point_qty:,.0f}")
    if r.runout_before_lead_time:
        why.append(f"cover {r.days_on_hand:.0f} days is shorter than the {r.lead_time_days:.0f}-day lead time")
    if r.open_po_qty > 0:
        why.append(f"{r.open_po_qty:,.0f} already on open PO (not counted in days of cover)")
    why.append(f"{r.criticality.lower()} item")
    rows.append({
        "plant_id": r.plant_id, "material_type": r.material_type, "material_id": r.material_id,
        "description": r.description, "uom": r.uom, "criticality": r.criticality,
        "urgency": urg, "inventory_status": r.inventory_status,
        "available_qty": r.available_qty, "safety_stock_qty": r.safety_stock_qty,
        "reorder_point_qty": r.reorder_point_qty, "max_stock_qty": r.max_stock_qty,
        "open_po_qty": r.open_po_qty, "open_pr_qty": r.open_pr_qty,
        "avg_daily_demand_qty": round(daily, 2), "days_on_hand": r.days_on_hand,
        "lead_time_days": r.lead_time_days, "projected_runout_date": runout, "latest_order_date": latest_pr,
        "below_reorder_level": bool(r.below_reorder_level), "runout_before_lead_time": bool(r.runout_before_lead_time),
        "suggested_qty": qty, "suggested_qty_source": qty_src,
        "min_order_qty": r.min_order_qty, "order_multiple": r.order_multiple,
        "unit_cost_inr": r.unit_cost_inr, "estimated_cost_inr": round(cost, 2),
        "neon_recommendation_id": None if pd.isna(r.recommendation_id) else r.recommendation_id,
        "neon_priority": None if pd.isna(r.source_priority) else r.source_priority,
        "neon_reason": None if pd.isna(r.source_reason) else r.source_reason,
        "shutdown_id": None if pd.isna(r.shutdown_id) else r.shutdown_id,
        "reason": "; ".join(why), "as_of_date": r.as_of_date})
order = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
rows.sort(key=lambda x: (order[x["urgency"]], x["days_on_hand"] if x["days_on_hand"] is not None else 1e9))
dump("reorder_list.json", {
    "as_of_date": ro.as_of_date.max(),
    "urgency_rules": {"CRITICAL": "runs out before lead time and item is VITAL/ESSENTIAL, or Neon status CRITICAL_SHORTAGE",
                      "HIGH": "runs out before lead time (DESIRABLE item)",
                      "MEDIUM": "below reorder point, covers the lead time, VITAL/ESSENTIAL",
                      "LOW": "below reorder point, covers the lead time, DESIRABLE"},
    "note": "Run-out uses days_on_hand from Neon (available stock / average demand) and ignores open POs; open PO quantities are shown beside it.",
    "rows": rows})
reg("reorder_list.json", len(rows), "Materials below reorder level or projected to run out before lead time", "plant x material")


# ------------------------------------------------------------ consumption_daily
c = rd("consumption.csv")
c["ds"] = pd.to_datetime(c.ds)
c = c.sort_values(["plant_id", "material_id", "ds"])
d0, d1 = c.ds.min(), c.ds.max()
ndays = (d1 - d0).days + 1
series = []
for (p, m, t), g in c.groupby(["plant_id", "material_id", "material_type"], sort=True):
    assert len(g) == ndays, (p, m, len(g))
    series.append({"plant_id": p, "material_id": m, "material_type": t,
                   "q": [int(x) if float(x).is_integer() else round(float(x), 3) for x in g.net_consumption]})
cal = c[c.material_id == c.material_id.iloc[0]]
shut_cal = {p: "".join(str(int(x)) for x in c[(c.plant_id == p) & (c.material_id == c[c.plant_id == p].material_id.iloc[0])].sort_values("ds").shutdown_day) for p in PLANTS}
dump("consumption_daily.json", {
    "start_date": d0.strftime("%Y-%m-%d"), "end_date": d1.strftime("%Y-%m-%d"), "days": ndays,
    "unit": "net issued quantity per day in the material's base UoM (movement 261 issues minus 262 reversals)",
    "layout": "series[i].q[j] is the consumption of that plant+material on start_date + j days; shutdown_flags[plant][j] is '1' on a planned shutdown day.",
    "shutdown_flags": shut_cal, "series": series}, compact=True)
reg("consumption_daily.json", len(c), "Daily net consumption per plant and material, dense calendar (zero days included)", "plant x material x day (stored as one array per series)")

# monthly roll-up (small, handy for charts and seasonality)
c["month"] = c.ds.dt.strftime("%Y-%m")
mon = c.groupby(["plant_id", "material_type", "material_id", "month"]).agg(
    qty=("net_consumption", "sum"), shutdown_days=("shutdown_day", "sum")).reset_index()
dump("consumption_monthly.json", {"unit": "net issued quantity per month, base UoM", "rows": [
    [r.plant_id, r.material_type, r.material_id, r.month, clean(r.qty), int(r.shutdown_days)] for r in mon.itertuples()],
    "columns": ["plant_id", "material_type", "material_id", "month", "qty", "shutdown_days"]}, compact=True)
reg("consumption_monthly.json", len(mon), "Monthly consumption per plant and material (derived from consumption_daily)", "plant x material x month")

# seasonality: average monthly total by calendar month, per plant and type (full years only)
sm = c.groupby(["plant_id", "material_type", "month"]).net_consumption.sum().reset_index()
sm["cm"] = sm.month.str[5:]
seas = sm.groupby(["plant_id", "material_type", "cm"]).net_consumption.mean().reset_index()
seas["index"] = seas.net_consumption / seas.groupby(["plant_id", "material_type"]).net_consumption.transform("mean")
dump("seasonality.json", {"basis": "mean of 2022-2025 monthly totals for each calendar month, divided by the mean month", "rows": records(seas.rename(columns={"cm": "calendar_month", "net_consumption": "avg_month_qty"}))})
reg("seasonality.json", len(seas), "Seasonal index by calendar month per plant and material type", "plant x type x calendar month")

# ------------------------------------------------------------------- shutdowns
sh = rd("shutdown.csv")
ev = sh[sh.kind == "SHUTDOWN"].copy()
mt = sh[sh.kind == "MAINTENANCE"].copy()
c["is_sd"] = c.shutdown_day == 1
tot_day = c.groupby(["plant_id", "material_type", "ds"]).agg(q=("net_consumption", "sum"), sd=("is_sd", "max")).reset_index()
per_pt = []
for (p, t), g in tot_day.groupby(["plant_id", "material_type"]):
    a, b = g[g.sd].q, g[~g.sd].q
    per_pt.append({"plant_id": p, "material_type": t, "shutdown_days": int(len(a)), "normal_days": int(len(b)),
                   "avg_daily_qty_during_shutdown": clean(a.mean()), "avg_daily_qty_outside_shutdown": clean(b.mean()),
                   "ratio_during_vs_outside": clean(a.mean() / b.mean())})
# per material
pm = []
for (p, m, t), g in c.groupby(["plant_id", "material_id", "material_type"]):
    a, b = g[g.is_sd].net_consumption.mean(), g[~g.is_sd].net_consumption.mean()
    pm.append({"plant_id": p, "material_id": m, "material_type": t, "avg_daily_during": clean(a), "avg_daily_outside": clean(b), "ratio": clean(a / b if b else None)})
# per event: window vs the same number of days immediately before
events = []
for e in ev.itertuples():
    s, en = pd.Timestamp(e.start_date), pd.Timestamp(e.end_date)
    row = {"event_id": e.event_id, "plant_id": e.plant_id, "start_date": e.start_date, "end_date": e.end_date,
           "days": int(e.days), "status": e.status, "by_type": {}}
    if en <= d1:
        pre = tot_day[(tot_day.plant_id == e.plant_id) & (tot_day.ds >= s - pd.Timedelta(days=int(e.days))) & (tot_day.ds < s)]
        dur = tot_day[(tot_day.plant_id == e.plant_id) & (tot_day.ds >= s) & (tot_day.ds <= en)]
        for t in TYPES:
            a, b = dur[dur.material_type == t].q, pre[pre.material_type == t].q
            row["by_type"][t] = {"qty_during": clean(a.sum()), "avg_daily_during": clean(a.mean()),
                                 "avg_daily_before": clean(b.mean()), "ratio": clean(a.mean() / b.mean())}
    events.append(row)
mt["in_history"] = mt.end_date <= d1.strftime("%Y-%m-%d")
mt_month = mt.assign(month=mt.start_date.str[:7]).groupby(["plant_id", "month", "maintenance_type", "status"]).agg(
    orders=("event_id", "count"), material_lines=("material_lines", "sum"), required_qty=("required_qty", "sum")).reset_index()
maint_rows = [[r.event_id, r.plant_id, r.start_date, r.end_date, r.maintenance_type, r.status, int(r.material_lines), clean(r.required_qty), r.requirement_date] for r in mt.itertuples()]
dump("shutdowns.json", {
    "history_end": d1.strftime("%Y-%m-%d"),
    "note": "Shutdown windows come from dim_shutdown_event (planned dates). Consumption during/outside is net issues of ZSPR+ZSPN. Events with status PLANNED start after history_end, so they have no consumption yet.",
    "shutdown_events": events, "during_vs_outside_by_plant_type": per_pt, "during_vs_outside_by_material": pm,
    "maintenance_columns": ["order_id", "plant_id", "start_date", "end_date", "maintenance_type", "status", "zspr_zspn_lines", "required_qty", "requirement_date"],
    "maintenance_orders": maint_rows, "maintenance_monthly": records(mt_month)}, compact=True)
reg("shutdowns.json", len(ev) + len(mt), "Planned shutdown and maintenance windows with consumption during vs outside them", "event (shutdown or maintenance order)")

# ------------------------------------------------------------------------ spend
sp = rd("spend.csv")
sp["variance_pct"] = np.where(sp.plan_value_inr > 0, sp.variance_inr / sp.plan_value_inr * 100, np.nan)
tot = sp.groupby(["plant_id", "material_type", "month"]).agg(plan=("plan_value_inr", "sum"), po=("actual_po_value_inr", "sum"), gr=("actual_gr_value_inr", "sum"), var=("variance_inr", "sum")).reset_index()
tot["variance_pct"] = np.where(tot.plan > 0, tot["var"] / tot.plan * 100, np.nan)
big = tot.reindex(tot["var"].abs().sort_values(ascending=False).index).head(15)
dump("spend_plan_vs_actual.json", {
    "months": [sp.month.min(), sp.month.max()],
    "note": "variance_inr = actual_gr_value_inr - plan_value_inr as stored in Neon business_plan_vs_actual (positive = spent more than planned); shutdown-driven lines (shutdown_driven = Y) are kept separate. Spend is in rupees because Neon holds no quantity plan.",
    "rows": records(sp), "monthly_totals": records(tot.rename(columns={"plan": "plan_value_inr", "po": "actual_po_value_inr", "gr": "actual_gr_value_inr", "var": "variance_inr"})),
    "largest_monthly_variances": records(big.rename(columns={"plan": "plan_value_inr", "po": "actual_po_value_inr", "gr": "actual_gr_value_inr", "var": "variance_inr"}))})
reg("spend_plan_vs_actual.json", len(sp), "Planned vs actual spend by month, material type and plant (shutdown-driven split out)", "plant x type x month x shutdown_driven")
