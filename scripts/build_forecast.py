#!/usr/bin/env python3
"""Turn the Context Flow forecast + backtest downloads into public/data/ forecast and accuracy files.

Usage (repo root): python3 scripts/build_forecast.py [raw_dir]   (default ../raw/forecast)
Inputs (all downloaded from Context Flow in this run):
  train.csv    training set asset (series_id, ds, net_consumption, material_type, shutdown_day, planned_maintenance_qty)
  future.csv   future known-covariate asset (series_id, ds, shutdown_day, planned_maintenance_qty), 2026-01-01..2026-12-31
  forecast.csv forecast asset: mean + quantiles 0.1..0.9 per series and day
  holdout.csv  /forecast-evaluation download: backtest on the last 365 days of history
Nothing is estimated by hand. Totals are sums of the point forecast (mean); quantiles are never summed.
"""
import json, os, sys
import numpy as np
import pandas as pd

RAW = sys.argv[1] if len(sys.argv) > 1 else "../raw/forecast"
OUT = "public/data"
EXP = "6b17c910f31ac42cc5affdf3"
HORIZONS = {3: ("2026-03-31", "2025-03-31"), 6: ("2026-06-30", "2025-06-30"), 12: ("2026-12-31", "2025-12-31")}


def r(x, n=2):
    return None if x is None or (isinstance(x, float) and np.isnan(x)) else round(float(x), n)


def dump(name, obj):
    with open(f"{OUT}/{name}", "w") as f:
        json.dump(obj, f, separators=(",", ":"))
    return os.path.getsize(f"{OUT}/{name}")


tr = pd.read_csv(f"{RAW}/train.csv")
fu = pd.read_csv(f"{RAW}/future.csv")
fc = pd.read_csv(f"{RAW}/forecast.csv")
ho = pd.read_csv(f"{RAW}/holdout.csv")

for d in (tr, fu, fc):
    d["material_id"] = d.series_id.str.split("|").str[0]
    d["plant_id"] = d.series_id.str.split("|").str[1]
ho["material_id"] = ho.item_id.str.split("|").str[0]
ho["plant_id"] = ho.item_id.str.split("|").str[1]
mt = tr.drop_duplicates("series_id").set_index("series_id").material_type
fc["material_type"] = fc.series_id.map(mt)
ho["material_type"] = ho.item_id.map(mt)
fu = fu.rename(columns={"shutdown_day": "sd", "planned_maintenance_qty": "pm"})
fc = fc.merge(fu[["series_id", "ds", "sd", "pm"]], on=["series_id", "ds"], how="left")
shut = tr[["series_id", "ds", "shutdown_day"]].rename(columns={"series_id": "item_id", "ds": "timestamp"})
ho = ho.merge(shut, on=["item_id", "timestamp"], how="left")
assert ho.shutdown_day.notna().all() and fc.sd.notna().all()
assert fc.groupby("series_id").size().eq(365).all() and ho.groupby("item_id").size().eq(365).all()

PLANTS = sorted(fc.plant_id.unique())
sizes = {}
rows = {}

# ---------- forecast_daily / accuracy_daily, split by plant ----------
fdates = sorted(fc.ds.unique())
hdates = sorted(ho.timestamp.unique())
for p in PLANTS:
    f = fc[fc.plant_id == p].sort_values(["series_id", "ds"])
    flags = fu[fu.plant_id == p].groupby("ds").sd.max().reindex(fdates).astype(int).tolist()
    maint = fu[fu.plant_id == p].groupby("ds").pm.sum().reindex(fdates).tolist()
    series = []
    for sid, g in f.groupby("series_id", sort=True):
        series.append({"material_id": g.material_id.iloc[0], "material_type": g.material_type.iloc[0],
                       "mean": [r(v, 1) for v in g.net_consumption_forecast],
                       "low": [r(v, 1) for v in g["0.1"]], "high": [r(v, 1) for v in g["0.9"]]})
    o = {"plant_id": p, "kind": "forecast", "start_date": fdates[0], "end_date": fdates[-1], "days": len(fdates),
         "unit": "net issued quantity per day in the material's base UoM",
         "range": "low = 0.1 quantile, high = 0.9 quantile of the Context Flow forecast for that day (an 80% band); mean = point forecast",
         "layout": "series[i].mean[j] is the forecast for start_date + j days",
         "shutdown_flags": flags, "planned_maintenance_qty": [r(v, 1) for v in maint], "series": series}
    n = f"forecast_daily_{p}.json"; sizes[n] = dump(n, o); rows[n] = len(series) * len(fdates)

    h = ho[ho.plant_id == p].sort_values(["item_id", "timestamp"])
    hflags = h.groupby("timestamp").shutdown_day.max().reindex(hdates).astype(int).tolist()
    series = []
    for sid, g in h.groupby("item_id", sort=True):
        series.append({"material_id": g.material_id.iloc[0], "material_type": g.material_type.iloc[0],
                       "actual": [r(v, 1) for v in g.actual], "predicted": [r(v, 1) for v in g.predicted],
                       "low": [r(v, 1) for v in g.lower], "high": [r(v, 1) for v in g.upper]})
    o = {"plant_id": p, "kind": "backtest", "start_date": hdates[0], "end_date": hdates[-1], "days": len(hdates),
         "note": "BACKTEST on held-out history (the model was trained without these 365 days). Not a forecast of the future.",
         "layout": "series[i].actual[j] / predicted[j] / low[j] / high[j] is start_date + j days",
         "shutdown_flags": hflags, "series": series}
    n = f"accuracy_daily_{p}.json"; sizes[n] = dump(n, o); rows[n] = len(series) * len(hdates)

# ---------- backtest totals ----------
def keyed(df, level):
    if level == "series": return ["plant_id", "material_type", "material_id"]
    if level == "plant_type": return ["plant_id", "material_type"]
    if level == "plant": return ["plant_id"]
    return []

LEVELS = ["series", "plant_type", "plant", "all"]
acc_rows = []
ho_series_tot = {}
for hz, (fend, hend) in HORIZONS.items():
    sub = ho[ho.timestamp <= hend]
    ser = sub.groupby(["plant_id", "material_type", "material_id"]).agg(actual=("actual", "sum"), predicted=("predicted", "sum")).reset_index()
    ser["rel"] = (ser.actual - ser.predicted) / ser.predicted
    ho_series_tot[hz] = ser
    for lv in LEVELS:
        k = keyed(ser, lv)
        g = ser.groupby(k).agg(actual=("actual", "sum"), predicted=("predicted", "sum")).reset_index() if k else \
            pd.DataFrame({"actual": [ser.actual.sum()], "predicted": [ser.predicted.sum()]})
        for _, x in g.iterrows():
            e = x.predicted - x.actual
            acc_rows.append({"level": lv, "plant_id": x.get("plant_id"), "material_type": x.get("material_type"),
                             "material_id": x.get("material_id"), "horizon_months": hz,
                             "window_start": "2025-01-01", "window_end": hend,
                             "actual": r(x.actual), "predicted": r(x.predicted), "error": r(e),
                             "pct_error": r(e / x.actual * 100, 3) if x.actual else None})
acc_rows = [{k: (None if (isinstance(v, float) and np.isnan(v)) else v) for k, v in d.items()} for d in acc_rows]
o = {"note": "BACKTEST: Context Flow trained on 2022-01-01..2024-12-31 and predicted the last 365 days of history (chronological hold-out); compared with actuals for the first 3/6/12 months of the held-out year 2025. error = predicted - actual (negative = under-forecast); pct_error is relative to actual. Totals are sums of the point forecast.",
     "rows": acc_rows}
n = "accuracy_totals.json"; sizes[n] = dump(n, o); rows[n] = len(acc_rows)

# ---------- shutdown vs normal ----------
def stats(d):
    a = d.actual.sum()
    return {"days": int(len(d)), "series_days": int(len(d)), "actual": r(a), "predicted": r(d.predicted.sum()),
            "wape_pct": r(d.absolute_error.sum() / a * 100, 3) if a else None,
            "bias_pct": r(d.signed_error.sum() / a * 100, 3) if a else None,
            "mae": r(d.absolute_error.mean(), 3), "rmse": r(np.sqrt(d.squared_error.mean()), 3),
            "interval_coverage_pct": r(d.within_interval.mean() * 100, 2)}
sd_rows = []
for (p, t), g in list(ho.groupby(["plant_id", "material_type"])) + [((pp, "ALL"), gg) for pp, gg in ho.groupby("plant_id")]:
    for flag, lab in ((1, "shutdown"), (0, "normal")):
        d = g[g.shutdown_day == flag]
        sd_rows.append({"plant_id": p, "material_type": t, "day_type": lab, **stats(d)})
        # per-event unrelated: keep day-level only
o = {"note": "BACKTEST over 2025 (held-out). shutdown = day inside a planned shutdown window from the shutdown calendar passed to the model as a known covariate; WAPE = sum|error| / sum(actual).", "rows": sd_rows}
n = "accuracy_shutdown.json"; sizes[n] = dump(n, o); rows[n] = len(sd_rows)

# ---------- by material ----------
am = []
for (p, t, m), g in ho.groupby(["plant_id", "material_type", "material_id"]):
    s = stats(g)
    sdg, ng = g[g.shutdown_day == 1], g[g.shutdown_day == 0]
    w = s["wape_pct"]
    rating = "good" if w < 4 else ("fair" if w < 7 else "poor")
    am.append({"plant_id": p, "material_type": t, "material_id": m, "wape_pct": w, "bias_pct": s["bias_pct"], "mae": s["mae"],
               "rmse": s["rmse"], "interval_coverage_pct": s["interval_coverage_pct"],
               "wape_shutdown_pct": stats(sdg)["wape_pct"], "wape_normal_pct": stats(ng)["wape_pct"], "rating": rating})
am.sort(key=lambda x: x["wape_pct"])
for i, x in enumerate(am): x["rank"] = i + 1
o = {"note": "BACKTEST over 2025. rating: good = WAPE < 4%, fair = 4-7%, poor >= 7%. rank 1 = best forecast.", "rows": am}
n = "accuracy_by_material.json"; sizes[n] = dump(n, o); rows[n] = len(am)

# ---------- forecast totals with a backtest-calibrated range ----------
ft = []
for hz, (fend, hend) in HORIZONS.items():
    sub = fc[fc.ds <= fend]
    ser = sub.groupby(["plant_id", "material_type", "material_id"]).agg(total=("net_consumption_forecast", "sum"), shutdown_days=("sd", "sum")).reset_index()
    bt = ho_series_tot[hz]
    # range: percentile 10 / 90 of the series-level backtest relative error (actual-predicted)/predicted
    # within the same plant+type; the point total stays the unadjusted sum of the mean forecast.
    band = bt.groupby(["plant_id", "material_type"]).rel.quantile([0.1, 0.9]).unstack().rename(columns={0.1: "lo", 0.9: "hi"}).reset_index()
    ser = ser.merge(band, on=["plant_id", "material_type"], how="left")
    ser["low"] = ser.total * (1 + ser.lo); ser["high"] = ser.total * (1 + ser.hi)
    for lv in LEVELS:
        k = keyed(ser, lv)
        if k:
            g = ser.groupby(k).agg(total=("total", "sum"), low=("low", "sum"), high=("high", "sum"), sd=("shutdown_days", "max")).reset_index()
        else:
            g = pd.DataFrame({"total": [ser.total.sum()], "low": [ser.low.sum()], "high": [ser.high.sum()], "sd": [np.nan]})
        for _, x in g.iterrows():
            ft.append({"level": lv, "plant_id": x.get("plant_id"), "material_type": x.get("material_type"), "material_id": x.get("material_id"),
                       "horizon_months": hz, "window_start": "2026-01-01", "window_end": fend,
                       "forecast_total": r(x.total), "range_low": r(x.low), "range_high": r(x.high),
                       "shutdown_days_in_window": None if np.isnan(x.sd) else int(x.sd)})
ft = [{k: (None if (isinstance(v, float) and np.isnan(v)) else v) for k, v in d.items()} for d in ft]
o = {"note": "forecast_total = sum of the daily point forecast (mean) over the window starting right after the last history day (2025-12-31). range_low/range_high are NOT sums of quantiles: they apply the 10th/90th percentile of the series-level backtest error on the same horizon (same plant and material type) to each series total, then add up. They describe how far past totals were off, not a statistical interval.",
     "rows": ft}
n = "forecast_totals.json"; sizes[n] = dump(n, o); rows[n] = len(ft)

json.dump({"sizes": sizes, "rows": rows}, open("/tmp/fc_out.json", "w"))
print(json.dumps({"sizes": sizes, "rows": rows}, indent=1))
