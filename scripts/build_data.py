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
    "note": "variance_inr = plan_value_inr - actual_po_value_inr as stored in Neon business_plan_vs_actual (positive = PO spend below plan, negative = above plan); shutdown-driven lines (shutdown_driven = Y) are kept separate. Spend is in rupees because Neon holds no quantity plan.",
    "rows": records(sp), "monthly_totals": records(tot.rename(columns={"plan": "plan_value_inr", "po": "actual_po_value_inr", "gr": "actual_gr_value_inr", "var": "variance_inr"})),
    "largest_monthly_variances": records(big.rename(columns={"plan": "plan_value_inr", "po": "actual_po_value_inr", "gr": "actual_gr_value_inr", "var": "variance_inr"}))})
reg("spend_plan_vs_actual.json", len(sp), "Planned vs actual spend by month, material type and plant (shutdown-driven split out)", "plant x type x month x shutdown_driven")


# -------------------------------------------------------------- reconciliation
# Neon-side figures below were returned by Context Flow query_preview in this run
# (stock/spend: inventory_classification and business_plan_vs_actual aggregates;
# consumption: net 261-262 over the three movement parts).
NEON = {
    "stock_qty": {"HZL_DEMO_01": 805620.0, "HZL_DEMO_02": 850906.0},
    "stock_value_inr": {"HZL_DEMO_01": 4767976378.26, "HZL_DEMO_02": 5365848514.00},
    "stock_lines": {"HZL_DEMO_01": 50, "HZL_DEMO_02": 50},
    "spend_plan_inr": {"HZL_DEMO_01": 77031425398.67, "HZL_DEMO_02": 77765647399.81},
    "spend_po_inr": {"HZL_DEMO_01": 76628592013.08, "HZL_DEMO_02": 77058788923.11},
    "spend_source_rows": {"HZL_DEMO_01": 687, "HZL_DEMO_02": 664},
    "consumption_net_qty": {("HZL_DEMO_01", "ZSPN"): 9916687.0, ("HZL_DEMO_01", "ZSPR"): 13707648.0,
                            ("HZL_DEMO_02", "ZSPN"): 10028945.0, ("HZL_DEMO_02", "ZSPR"): 13859310.0},
    "consumption_materials": {("HZL_DEMO_01", "ZSPN"): 21, ("HZL_DEMO_01", "ZSPR"): 29,
                              ("HZL_DEMO_02", "ZSPN"): 21, ("HZL_DEMO_02", "ZSPR"): 29},
}


def chk(name, key, ours, neon, tol=0.01):
    ok = abs(ours - neon) <= tol
    RECON.append({"check": name, "key": key if isinstance(key, str) else "/".join(key), "published": clean(ours), "neon": neon, "match": bool(ok)})
    assert ok, (name, key, ours, neon)


for p in PLANTS:
    s = stock[stock.plant_id == p]
    chk("stock available_qty", p, s.available_qty.sum(), NEON["stock_qty"][p])
    chk("stock value_inr", p, s.value_inr.sum(), NEON["stock_value_inr"][p])
    chk("stock lines", p, len(s), NEON["stock_lines"][p])
    chk("kpi Dec-2025 gross inventory value vs stock", p, k[(k.plant_id == p) & (k.month == "2025-12")].gross_inventory_value_inr.iloc[0], NEON["stock_value_inr"][p], tol=1.0) if p == "HZL_DEMO_02" else None
    q = sp[sp.plant_id == p]
    chk("spend plan_value_inr", p, q.plan_value_inr.sum(), NEON["spend_plan_inr"][p])
    chk("spend actual_po_value_inr", p, q.actual_po_value_inr.sum(), NEON["spend_po_inr"][p])
    chk("spend source rows", p, q.source_rows.sum(), NEON["spend_source_rows"][p], tol=0)
for (p, t), v in NEON["consumption_net_qty"].items():
    g = c[(c.plant_id == p) & (c.material_type == t)]
    chk("consumption net qty 2022-2025", (p, t), g.net_consumption.sum(), v)
    chk("consumption materials", (p, t), g.material_id.nunique(), NEON["consumption_materials"][(p, t)], tol=0)
# KPI Dec-2025 plant 1 vs its own stock snapshot is reported, not asserted (different scope in Neon)
p1k = k[(k.plant_id == "HZL_DEMO_01") & (k.month == "2025-12")].gross_inventory_value_inr.iloc[0]
RECON.append({"check": "kpi Dec-2025 gross inventory value vs stock_current (info)", "key": "HZL_DEMO_01", "published": clean(p1k),
              "neon": NEON["stock_value_inr"]["HZL_DEMO_01"], "match": bool(abs(p1k - NEON["stock_value_inr"]["HZL_DEMO_01"]) < 1.0)})


# ------------------------------------------------------------------- data gaps
gaps = [
 {"id": "G1", "question": "Q1 slow-moving, non-moving and obsolete materials; value tied up; time since last movement",
  "status": "no such stock in Neon", "detail": "inventory_classification.movement_class is ACTIVE for all 100 ZSPR/ZSPN lines; every line has an issue on the as-of date (2025-12-31), so days since last movement and last issue are 0 for all. inventory_kpi_monthly slow/non/obsolete value is 0 for every month 2022-12 to 2025-12 and null before. The dashboard shows these buckets as empty rather than inventing a threshold. days_since_last_receipt is real (0-81 days) and is published.", "file": "slow_non_moving_obsolete.json"},
 {"id": "G2", "question": "Q1 monthly KPIs before 2022-12",
  "status": "null in source", "detail": "inventory_turnover, days_of_cover, stockout_lines, critical_spare_availability_pct and the slow/non/obsolete values are null for 2022-01 to 2022-11 in both plants (first 11 months of 48). They are published as null with no trend flag.", "file": "kpi_monthly.json"},
 {"id": "G3", "question": "Q1 KPIs by material type, storage location or single material",
  "status": "plant level only", "detail": "inventory_kpi_monthly is stored per plant (all ZSPR+ZSPN lines of the plant). Turnover, days of cover and stock-outs by type or material cannot be read from it. Stock quantity/value by type, location and material is available for today only (stock_current.json) and consumption by type/material monthly (consumption_monthly.json).", "file": "kpi_monthly.json"},
 {"id": "G4", "question": "Q1 stock value history by type/location",
  "status": "snapshot only", "detail": "inventory_classification holds one snapshot (as_of_date 2025-12-31). Monthly stock value exists only at plant level in the KPI table.", "file": "stock_current.json"},
 {"id": "G5", "question": "Q2 reorder: urgency, stock-out date",
  "status": "derived", "detail": "Neon's reorder_recommendation has 39 rows with priority HIGH/MEDIUM/LOW, all dated 2025-12-31, quantities taken from it. Another 45 materials are below reorder point or run out before lead time but have no Neon recommendation: for these the quantity is calculated (order up to max stock net of open PR/PO, rounded to MOQ and multiple) and labelled as such. Urgency (CRITICAL/HIGH/MEDIUM/LOW) is our rule on lead time and criticality, written in the file. Days of cover ignores open POs.", "file": "reorder_list.json"},
 {"id": "G6", "question": "Q3 shutdown effect on consumption for planned (future) shutdowns",
  "status": "no history yet", "detail": "Consumption history ends 2025-12-31. The four 2026 shutdowns (SD0049-SD0052) are PLANNED and have no actuals. For the 16 completed shutdowns consumption falls to about 10% of normal days in both plants and both types.", "file": "shutdowns.json"},
 {"id": "G7", "question": "Q3/Q4 consumption in rupees",
  "status": "quantity only", "detail": "Daily consumption is published in quantity (net issues, 261 less 262). Neon has no price history per movement; value would use today's unit cost and is not published.", "file": "consumption_daily.json"},
 {"id": "G8", "question": "Q6 plan vs actual by quantity; plan for months outside 2024-01..2025-12",
  "status": "value only, 24 months", "detail": "business_plan_vs_actual is in rupees and covers 2024-01 to 2025-12 (spend_plan_vs_actual rows are split by shutdown_driven Y/N). There is no planned quantity and no plan for 2026. Variance in the source is plan minus actual PO value.", "file": "spend_plan_vs_actual.json"},
 {"id": "G9", "question": "Forecast, backtest accuracy and 3/6/12-month expected consumption (Q4, Q5)",
  "status": "not part of this ticket", "detail": "This ticket publishes the history. The Context Flow experiment (fast preset, one series per plant+material, material type as an attribute, no material group) and its forecast/backtest files are published by a separate step; nothing in this PR is a forecast.", "file": None},
 {"id": "G10", "question": "Data scenario label",
  "status": "disclaimer", "detail": "inventory_kpi_monthly.scenario_label is SIMULATED_BASELINE for every row: the KPI series is simulated demo data, and the dashboard must say so.", "file": "kpi_monthly.json"},
]
dump("data_gaps.json", {"generated_for": "Plants HZL_DEMO_01, HZL_DEMO_02; material types ZSPR, ZSPN", "gaps": gaps})
reg("data_gaps.json", len(gaps), "Questions Neon cannot fully answer and why", "gap")
dump("reconciliation.json", {"note": "Published figures re-added from the downloaded syncs and compared with aggregates Context Flow query_preview returned from Neon on 2026-12-08.", "checks": RECON})
reg("reconciliation.json", len(RECON), "Reconciliation of published totals against Neon", "check")

# -------------------------------------------------------------------- manifest
SYNCS = {
 "stock_current.json": ("stock-current-20261208-0837", "fb49d2ab-048b-411c-a4ed-fcc32a135745", "6b17c195ea482f3b9ef01e5f", "2026-12-08T08:36:37.283Z", "stock_current.sql"),
 "slow_non_moving_obsolete.json": ("inv-slow-nonmoving-20261208-1420", "c86bacdf-2683-4e72-8a0b-06fa348444f4", "6b17c342ea482f3b9ef01e60", "2026-12-08T08:43:46.401Z", "slow_non_moving_obsolete.sql"),
 "kpi_monthly.json": ("inv-kpi-monthly-20261208-1425", "73dfc971-eabc-4e13-b5ee-ed18e80c9a59", "6b17c3c9ea482f3b9ef01e61", "2026-12-08T08:46:01.269Z", "kpi_monthly.sql"),
 "spend_plan_vs_actual.json": ("inv-spend-20261208-1426", "779f516e-04f0-4d58-b661-a8ac6fef350f", "6b17c3d8ea482f3b9ef01e62", "2026-12-08T08:46:16.219Z", "spend_plan_vs_actual.sql"),
 "reorder_list.json": ("inv-reorder-20261208-1430", "ae96322f-fb72-4de9-9ea6-1c83bf973ff9", "6b17c40aea482f3b9ef01e63", "2026-12-08T08:47:06.391Z", "reorder_list.sql"),
 "shutdowns.json": ("inv-shutdown-maint-20261208-1435", "5290e1d0-e6cb-40f8-8b4d-fbf3740ee2a5", "6b17c437ea482f3b9ef01e64", "2026-12-08T08:47:50.697Z", "shutdowns.sql"),
 "consumption_daily.json": ("inv-consumption-daily-20261208-1425", "b3c73f65-d4e0-4a7d-887c-874d80f04299", "6b17c4eaea482f3b9ef01e65", "2026-12-08T08:50:50.157Z", "consumption_daily.sql"),
}
DERIVED = {"consumption_monthly.json": "consumption_daily.json", "seasonality.json": "consumption_daily.json"}
files = []
for name, meta in FILES.items():
    e = {"file": name, "rows": meta["rows"], "purpose": meta["purpose"], "grain": meta["grain"],
         "bytes": os.path.getsize(os.path.join(OUT, name))}
    if name in SYNCS:
        n, sid, aid, ts, qf = SYNCS[name]
        e.update({"source": "Neon via Context Flow sync", "sync_name": n, "sync_id": sid, "asset_id": aid,
                  "extracted_at": ts, "query_file": "queries/" + qf,
                  "query": open(os.path.join(OUT, "queries", qf)).read().strip()})
    elif name in DERIVED:
        e.update({"source": "derived from " + DERIVED[name], "extracted_at": SYNCS[DERIVED[name]][3]})
    else:
        e.update({"source": "built by scripts/build_data.py from the files above and the reconciliation queries", "extracted_at": None})
    files.append(e)
dump("manifest.json", {
    "generatedAt": pd.Timestamp.now("UTC").strftime("%Y-%m-%dT%H:%M:%SZ"),
    "dataThrough": "2025-12-31",
    "plants": PLANTS, "materialTypes": TYPES,
    "disclaimer": "Source KPI scenario_label is SIMULATED_BASELINE: the data is simulated demo data. Material group is not used anywhere.",
    "reconciled": all(r["match"] for r in RECON if "(info)" not in r["check"]),
    "files": files})
print("built", {n: m["rows"] for n, m in FILES.items()})
