#!/usr/bin/env python3
"""Every file in manifest.json parses, row counts match, files < 15 MB, no material_group anywhere."""
import json, os, sys

D = "public/data"
m = json.load(open(f"{D}/manifest.json"))
bad = []


def count(name, o):
    if name == "stock_current.json" or name == "slow_non_moving_obsolete.json" or name == "kpi_monthly.json" or name == "reorder_list.json" or name == "spend_plan_vs_actual.json" or name == "seasonality.json":
        return len(o["rows"])
    if name == "consumption_daily.json":
        return len(o["series"]) * o["days"]
    if name == "consumption_monthly.json":
        return len(o["rows"])
    if name == "shutdowns.json":
        return len(o["shutdown_events"]) + len(o["maintenance_orders"])
    if name == "data_gaps.json":
        return len(o["gaps"])
    if name == "reconciliation.json":
        return len(o["checks"])
    if name.startswith(("forecast_daily_", "accuracy_daily_")):
        return len(o["series"]) * o["days"]
    if name in ("forecast_totals.json", "accuracy_totals.json", "accuracy_shutdown.json", "accuracy_by_material.json"):
        return len(o["rows"])
    if name == "forecast_meta.json":
        return 1
    raise KeyError(name)


for f in m["files"]:
    p = f"{D}/{f['file']}"
    o = json.load(open(p))
    n = count(f["file"], o)
    size = os.path.getsize(p)
    if n != f["rows"]:
        bad.append(f"{f['file']}: rows {n} != manifest {f['rows']}")
    if size >= 15 * 1024 * 1024:
        bad.append(f"{f['file']}: {size} bytes too large")
    if "material_group" in open(p).read():
        bad.append(f"{f['file']}: mentions material_group")
    if not f.get("query") and f["file"] in ("stock_current.json",):
        bad.append(f"{f['file']}: no query")
    print(f"ok {f['file']:34s} rows={n:>7} bytes={size}")
if not m.get("reconciled"):
    bad.append("reconciliation failed")
if bad:
    print("\n".join(bad))
    sys.exit(1)
print("validation passed")
