#!/usr/bin/env python3
"""Write public/data/SCHEMA.md from manifest.json (row counts, ids, exact SQL) plus the field notes below."""
import json

m = json.load(open("public/data/manifest.json"))
FIELDS = {
 "stock_current.json": "`as_of_date`; `by_plant_type[]` {plant_id, material_type, materials, lines, qty, value_inr}; `by_plant_type_location[]` {plant_id, material_type, storage_location_code, lines, qty, value_inr}; `rows[]` {plant_id, material_type, storage_location_code, storage_location_id, material_id, description, uom, criticality, abc_class, xyz_class, available_qty (base UoM), unit_cost_inr (INR), value_inr (INR), inventory_status NORMAL/UNDERSTOCK/CRITICAL_SHORTAGE, as_of_date}.",
 "slow_non_moving_obsolete.json": "`summary[]` per plant/type/movement_class {lines, qty, value_inr, max_days_since_last_movement}; `rows[]` adds movement_class, max_stock_qty, days_on_hand, trailing_12m_demand_qty, last_any_movement / last_issue / last_receipt (YYYY-MM-DD), days_since_last_movement / _issue / _receipt, above_max_qty, above_max_value_inr, stagnation_bucket.",
 "kpi_monthly.json": "`rows[]` per plant and month (YYYY-MM): gross_inventory_qty, gross_inventory_value_inr (INR), consumption_qty, consumption_value_inr (INR), inventory_turnover (x), days_of_cover (days), stockout_lines, stock_lines, critical_spare_availability_pct (%), slow/non_moving/obsolete_value_inr, receipt_value_inr, on_order_value_inr, shutdown_consumption_value_inr, receipt_to_consumption_ratio, `<kpi>_trend` = better/worse/flat/null (month on month, rules in `trend_rules`), worsening_kpis[].",
 "reorder_list.json": "`rows[]` per plant+material: urgency CRITICAL/HIGH/MEDIUM/LOW (rules in file), available_qty, safety_stock_qty, reorder_point_qty, max_stock_qty, open_po_qty, open_pr_qty, avg_daily_demand_qty, days_on_hand, lead_time_days, projected_runout_date, latest_order_date, below_reorder_level, runout_before_lead_time, suggested_qty + suggested_qty_source, estimated_cost_inr (INR), neon_* fields from reorder_recommendation, plain-language `reason`.",
 "consumption_daily.json": "`start_date`, `end_date`, `days`; `series[]` {plant_id, material_id, material_type, q[]} where q[j] is net issued quantity (base UoM) on start_date + j; `shutdown_flags[plant]` string of 0/1 per day.",
 "consumption_monthly.json": "`columns` = plant_id, material_type, material_id, month (YYYY-MM), qty, shutdown_days; `rows` are arrays in that order.",
 "seasonality.json": "`rows[]` {plant_id, material_type, calendar_month (01-12), avg_month_qty, index (1.0 = average month)}.",
 "shutdowns.json": "`shutdown_events[]` {event_id, plant_id, start_date, end_date, days, status COMPLETED/PLANNED, by_type{ZSPR,ZSPN}{qty_during, avg_daily_during, avg_daily_before (same number of days before the window), ratio}}; `during_vs_outside_by_plant_type[]`; `during_vs_outside_by_material[]`; `maintenance_orders[]` (columns listed in file); `maintenance_monthly[]`.",
 "spend_plan_vs_actual.json": "`rows[]` {month, plant_id, material_type, shutdown_driven Y/N, plan_value_inr, actual_po_value_inr, actual_gr_value_inr, variance_inr (= plan - actual PO as stored in Neon), source_rows, variance_pct}; `monthly_totals[]` (Y+N combined); `largest_monthly_variances[]`.",
 "data_gaps.json": "`gaps[]` {id, question, status, detail, file}.",
 "reconciliation.json": "`checks[]` {check, key, published, neon, match}.",
}
out = ["# Data published under `public/data/`", "",
       f"Generated {m['generatedAt']}; data describes history through **{m['dataThrough']}**.", "",
       f"> {m['disclaimer']}", "",
       "Scope: plants HZL_DEMO_01 and HZL_DEMO_02, SAP material types ZSPR and ZSPN. Material group is never used. All extracts ran through Context Flow (Neon integration), read-only. `scripts/build_data.py` turns the downloaded sync CSVs into these JSON files; `scripts/validate_data.py` checks them.", "",
       "Conventions: quantities are in each material's base unit of measure; money is INR; dates are YYYY-MM-DD (months YYYY-MM); missing values are `null`. Nothing here is a forecast or a backtest.", ""]
for f in m["files"]:
    out += [f"## {f['file']}", "", f"- **Purpose:** {f['purpose']}", f"- **Grain:** {f['grain']}", f"- **Rows:** {f['rows']:,}", f"- **Fields:** {FIELDS.get(f['file'], '')}", f"- **Source:** {f['source']}"]
    if f.get("sync_id"):
        out += [f"- **Context Flow sync:** `{f['sync_name']}` (sync id `{f['sync_id']}`, asset `{f['asset_id']}`), finished {f['extracted_at']}", "- **Exact SQL:**", "", "```sql", f["query"], "```"]
    out.append("")
out += ["## Caveats", "",
        "- KPI rows are labelled SIMULATED_BASELINE in Neon; turnover, days of cover, stock-outs and slow/non/obsolete values are null before 2022-12.",
        "- Slow, non-moving and obsolete stock is empty in Neon (every line ACTIVE, moved on the snapshot date). See `data_gaps.json` G1.",
        "- Reorder suggested quantities come from Neon's recommendation where one exists, otherwise are calculated and labelled; urgency is a rule defined in the file.",
        "- Shutdown 2026 events are PLANNED and have no consumption history yet.",
        "- Spend is in INR only; Neon has no planned quantity.",
        "- Anything Neon cannot answer is listed in `data_gaps.json`.", ""]
open("public/data/SCHEMA.md", "w").write("\n".join(out))
print("SCHEMA.md written")
