# Data published under `public/data/`

Generated 2026-12-08T09:03:29Z; data describes history through **2025-12-31**.

> Source KPI scenario_label is SIMULATED_BASELINE: the data is simulated demo data. Material group is not used anywhere.

Scope: plants HZL_DEMO_01 and HZL_DEMO_02, SAP material types ZSPR and ZSPN. Material group is never used. All extracts ran through Context Flow (Neon integration), read-only. `scripts/build_data.py` turns the downloaded sync CSVs into these JSON files; `scripts/validate_data.py` checks them.

Conventions: quantities are in each material's base unit of measure; money is INR; dates are YYYY-MM-DD (months YYYY-MM); missing values are `null`. Nothing here is a forecast or a backtest.

## stock_current.json

- **Purpose:** Stock today by plant, material type, storage location and material
- **Grain:** plant x material x storage location (one snapshot)
- **Rows:** 100
- **Fields:** `as_of_date`; `by_plant_type[]` {plant_id, material_type, materials, lines, qty, value_inr}; `by_plant_type_location[]` {plant_id, material_type, storage_location_code, lines, qty, value_inr}; `rows[]` {plant_id, material_type, storage_location_code, storage_location_id, material_id, description, uom, criticality, abc_class, xyz_class, available_qty (base UoM), unit_cost_inr (INR), value_inr (INR), inventory_status NORMAL/UNDERSTOCK/CRITICAL_SHORTAGE, as_of_date}.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `stock-current-20261208-0837` (sync id `fb49d2ab-048b-411c-a4ed-fcc32a135745`, asset `6b17c195ea482f3b9ef01e5f`), finished 2026-12-08T08:36:37.283Z
- **Exact SQL:**

```sql
SELECT ic.plant_id, dm.material_type, ic.storage_location_id, sl.storage_location_code, ic.material_id, dm.material_description AS description, g.base_uom AS uom, dm.criticality, ic.abc_class, ic.xyz_class, ic.available_qty, dm.unit_cost_inr, ic.inventory_value_inr AS value_inr, ic.inventory_status, to_char(ic.as_of_date,'YYYY-MM-DD') AS as_of_date FROM public.inventory_classification ic JOIN public.dim_material dm ON dm.material_id = ic.material_id JOIN public.ref_material_group g ON g.material_group = dm.material_group JOIN public.dim_storage_location sl ON sl.storage_location_id = ic.storage_location_id WHERE ic.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN') ORDER BY ic.plant_id, dm.material_type, ic.storage_location_id, ic.material_id
```

## slow_non_moving_obsolete.json

- **Purpose:** Movement class, value and days since last movement per material and storage location
- **Grain:** plant x material x storage location
- **Rows:** 100
- **Fields:** `summary[]` per plant/type/movement_class {lines, qty, value_inr, max_days_since_last_movement}; `rows[]` adds movement_class, max_stock_qty, days_on_hand, trailing_12m_demand_qty, last_any_movement / last_issue / last_receipt (YYYY-MM-DD), days_since_last_movement / _issue / _receipt, above_max_qty, above_max_value_inr, stagnation_bucket.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-slow-nonmoving-20261208-1420` (sync id `c86bacdf-2683-4e72-8a0b-06fa348444f4`, asset `6b17c342ea482f3b9ef01e60`), finished 2026-12-08T08:43:46.401Z
- **Exact SQL:**

```sql
WITH mv AS (SELECT plant_id, material_id, posting_date, movement_type FROM public.fact_material_movement_part_001 UNION ALL SELECT plant_id, material_id, posting_date, movement_type FROM public.fact_material_movement_part_002 UNION ALL SELECT plant_id, material_id, posting_date, movement_type FROM public.fact_material_movement_part_003), lm AS (SELECT plant_id, material_id, max(posting_date) AS last_any_movement, max(posting_date) FILTER (WHERE movement_type = 261) AS last_issue, max(posting_date) FILTER (WHERE movement_type = 101) AS last_receipt FROM mv WHERE plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') GROUP BY 1, 2) SELECT ic.plant_id, dm.material_type, ic.storage_location_id, sl.storage_location_code, ic.material_id, dm.material_description AS description, g.base_uom AS uom, ic.movement_class, ic.available_qty, ic.inventory_value_inr AS value_inr, ic.max_stock_qty, ic.days_on_hand, ic.trailing_12m_demand_qty, to_char(ic.as_of_date,'YYYY-MM-DD') AS as_of_date, to_char(lm.last_any_movement,'YYYY-MM-DD') AS last_any_movement, to_char(lm.last_issue,'YYYY-MM-DD') AS last_issue, to_char(lm.last_receipt,'YYYY-MM-DD') AS last_receipt, (ic.as_of_date - lm.last_any_movement) AS days_since_last_movement, (ic.as_of_date - lm.last_issue) AS days_since_last_issue, (ic.as_of_date - lm.last_receipt) AS days_since_last_receipt FROM public.inventory_classification ic JOIN public.dim_material dm ON dm.material_id = ic.material_id JOIN public.ref_material_group g ON g.material_group = dm.material_group JOIN public.dim_storage_location sl ON sl.storage_location_id = ic.storage_location_id LEFT JOIN lm ON lm.plant_id = ic.plant_id AND lm.material_id = ic.material_id WHERE ic.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN') ORDER BY ic.plant_id, dm.material_type, ic.material_id
```

## kpi_monthly.json

- **Purpose:** Monthly inventory KPIs per plant with better/worse trend flags
- **Grain:** plant x month
- **Rows:** 96
- **Fields:** `rows[]` per plant and month (YYYY-MM): gross_inventory_qty, gross_inventory_value_inr (INR), consumption_qty, consumption_value_inr (INR), inventory_turnover (x), days_of_cover (days), stockout_lines, stock_lines, critical_spare_availability_pct (%), slow/non_moving/obsolete_value_inr, receipt_value_inr, on_order_value_inr, shutdown_consumption_value_inr, receipt_to_consumption_ratio, `<kpi>_trend` = better/worse/flat/null (month on month, rules in `trend_rules`), worsening_kpis[].
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-kpi-monthly-20261208-1425` (sync id `73dfc971-eabc-4e13-b5ee-ed18e80c9a59`, asset `6b17c3c9ea482f3b9ef01e61`), finished 2026-12-08T08:46:01.269Z
- **Exact SQL:**

```sql
SELECT k.posting_month AS month, k.plant_id, k.scenario_label AS scenario, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='GROSS_INVENTORY_QTY') AS gross_inventory_qty, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='GROSS_INVENTORY_VALUE_INR') AS gross_inventory_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='CONSUMPTION_QTY') AS consumption_qty, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='CONSUMPTION_VALUE_INR') AS consumption_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='INVENTORY_TURNOVER') AS inventory_turnover, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='DAYS_ON_HAND') AS days_of_cover, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='STOCKOUT_LINES') AS stockout_lines, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='STOCK_LINES') AS stock_lines, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='CRITICAL_SPARE_AVAILABILITY_PCT') AS critical_spare_availability_pct, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='SLOW_MOVING_VALUE_INR') AS slow_moving_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='NON_MOVING_VALUE_INR') AS non_moving_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='OBSOLETE_VALUE_INR') AS obsolete_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='RECEIPT_VALUE_INR') AS receipt_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='ON_ORDER_VALUE_INR') AS on_order_value_inr, MAX(k.kpi_value) FILTER (WHERE k.kpi_code='SHUTDOWN_CONSUMPTION_VALUE_INR') AS shutdown_consumption_value_inr FROM public.inventory_kpi_monthly k WHERE k.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') GROUP BY 1,2,3 ORDER BY 2,1
```

## reorder_list.json

- **Purpose:** Materials below reorder level or projected to run out before lead time
- **Grain:** plant x material
- **Rows:** 84
- **Fields:** `rows[]` per plant+material: urgency CRITICAL/HIGH/MEDIUM/LOW (rules in file), available_qty, safety_stock_qty, reorder_point_qty, max_stock_qty, open_po_qty, open_pr_qty, avg_daily_demand_qty, days_on_hand, lead_time_days, projected_runout_date, latest_order_date, below_reorder_level, runout_before_lead_time, suggested_qty + suggested_qty_source, estimated_cost_inr (INR), neon_* fields from reorder_recommendation, plain-language `reason`.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-reorder-20261208-1430` (sync id `ae96322f-fb72-4de9-9ea6-1c83bf973ff9`, asset `6b17c40aea482f3b9ef01e63`), finished 2026-12-08T08:47:06.391Z
- **Exact SQL:**

```sql
SELECT ic.plant_id, dm.material_type, ic.material_id, dm.material_description AS description, g.base_uom AS uom, dm.criticality, ic.available_qty, ic.safety_stock_qty, ic.reorder_point_qty, ic.max_stock_qty, ic.days_on_hand, dm.planned_delivery_days AS lead_time_days, dm.unit_cost_inr, dm.min_order_qty, dm.order_multiple, ic.trailing_12m_demand_qty, COALESCE(r.open_pr_qty,0) AS open_pr_qty, COALESCE(r.open_po_qty,0) AS open_po_qty, (ic.available_qty < ic.reorder_point_qty) AS below_reorder_level, (ic.days_on_hand < dm.planned_delivery_days) AS runout_before_lead_time, r.recommendation_id, r.priority AS source_priority, to_char(r.recommended_pr_date,'YYYY-MM-DD') AS recommended_pr_date, r.recommended_qty, r.estimated_value_inr, r.recommendation_reason AS source_reason, r.shutdown_id, to_char(ic.as_of_date,'YYYY-MM-DD') AS as_of_date FROM public.inventory_classification ic JOIN public.dim_material dm ON dm.material_id = ic.material_id JOIN public.ref_material_group g ON g.material_group = dm.material_group LEFT JOIN public.reorder_recommendation r ON r.material_id = ic.material_id AND r.plant_id = ic.plant_id WHERE ic.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN') AND (r.recommendation_id IS NOT NULL OR ic.available_qty < ic.reorder_point_qty OR ic.days_on_hand < dm.planned_delivery_days) ORDER BY ic.plant_id, ic.material_id
```

## consumption_daily.json

- **Purpose:** Daily net consumption per plant and material, dense calendar (zero days included)
- **Grain:** plant x material x day (stored as one array per series)
- **Rows:** 146,100
- **Fields:** `start_date`, `end_date`, `days`; `series[]` {plant_id, material_id, material_type, q[]} where q[j] is net issued quantity (base UoM) on start_date + j; `shutdown_flags[plant]` string of 0/1 per day.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-consumption-daily-20261208-1425` (sync id `b3c73f65-d4e0-4a7d-887c-874d80f04299`, asset `6b17c4eaea482f3b9ef01e65`), finished 2026-12-08T08:50:50.157Z
- **Exact SQL:**

```sql
WITH mv AS (SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE movement_type IN (261, 262)), series AS (SELECT DISTINCT mv.plant_id, mv.material_id, dm.material_type FROM mv JOIN public.dim_material dm ON dm.material_id = mv.material_id WHERE mv.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN')), shut AS (SELECT DISTINCT se.plant_id, generate_series(se.planned_start_date, se.planned_end_date, INTERVAL '1 day')::date AS d FROM public.dim_shutdown_event se WHERE se.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02')), days AS (SELECT generate_series(DATE '2022-01-01', DATE '2025-12-31', INTERVAL '1 day')::date AS d), daily AS (SELECT plant_id, material_id, posting_date, SUM(CASE WHEN movement_type = 261 THEN quantity ELSE -quantity END) AS q FROM mv GROUP BY 1, 2, 3) SELECT s.plant_id, s.material_id, s.material_type, to_char(days.d, 'YYYY-MM-DD') AS ds, COALESCE(daily.q, 0) AS net_consumption, CASE WHEN shut.d IS NULL THEN 0 ELSE 1 END AS shutdown_day FROM series s CROSS JOIN days LEFT JOIN daily ON daily.plant_id = s.plant_id AND daily.material_id = s.material_id AND daily.posting_date = days.d LEFT JOIN shut ON shut.plant_id = s.plant_id AND shut.d = days.d ORDER BY s.plant_id, s.material_id, days.d
```

## consumption_monthly.json

- **Purpose:** Monthly consumption per plant and material (derived from consumption_daily)
- **Grain:** plant x material x month
- **Rows:** 4,800
- **Fields:** `columns` = plant_id, material_type, material_id, month (YYYY-MM), qty, shutdown_days; `rows` are arrays in that order.
- **Source:** derived from consumption_daily.json

## seasonality.json

- **Purpose:** Seasonal index by calendar month per plant and material type
- **Grain:** plant x type x calendar month
- **Rows:** 48
- **Fields:** `rows[]` {plant_id, material_type, calendar_month (01-12), avg_month_qty, index (1.0 = average month)}.
- **Source:** derived from consumption_daily.json

## shutdowns.json

- **Purpose:** Planned shutdown and maintenance windows with consumption during vs outside them
- **Grain:** event (shutdown or maintenance order)
- **Rows:** 1,456
- **Fields:** `shutdown_events[]` {event_id, plant_id, start_date, end_date, days, status COMPLETED/PLANNED, by_type{ZSPR,ZSPN}{qty_during, avg_daily_during, avg_daily_before (same number of days before the window), ratio}}; `during_vs_outside_by_plant_type[]`; `during_vs_outside_by_material[]`; `maintenance_orders[]` (columns listed in file); `maintenance_monthly[]`.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-shutdown-maint-20261208-1435` (sync id `5290e1d0-e6cb-40f8-8b4d-fbf3740ee2a5`, asset `6b17c437ea482f3b9ef01e64`), finished 2026-12-08T08:47:50.697Z
- **Exact SQL:**

```sql
SELECT 'SHUTDOWN' AS kind, se.shutdown_id AS event_id, se.plant_id, to_char(se.planned_start_date,'YYYY-MM-DD') AS start_date, to_char(se.planned_end_date,'YYYY-MM-DD') AS end_date, (se.planned_end_date - se.planned_start_date + 1) AS days, se.status, 'SHUTDOWN' AS maintenance_type, NULL AS requirement_date, 0 AS material_lines, 0 AS required_qty FROM public.dim_shutdown_event se WHERE se.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') UNION ALL SELECT 'MAINTENANCE', mo.maintenance_order_id, eq.plant_id, to_char(mo.planned_start_date,'YYYY-MM-DD'), to_char(mo.planned_end_date,'YYYY-MM-DD'), (mo.planned_end_date - mo.planned_start_date + 1), CASE WHEN mo.planned_end_date < DATE '2026-01-01' THEN 'COMPLETED' ELSE 'PLANNED' END, mo.maintenance_type, to_char(mo.requirement_date,'YYYY-MM-DD'), COALESCE(l.n,0), COALESCE(l.q,0) FROM public.dim_maintenance_order mo JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id LEFT JOIN (SELECT fr.maintenance_order_id, COUNT(*) AS n, SUM(fr.required_qty) AS q FROM public.fact_maintenance_requirement fr JOIN public.dim_material dm ON dm.material_id = fr.material_id WHERE dm.material_type IN ('ZSPR','ZSPN') GROUP BY 1) l ON l.maintenance_order_id = mo.maintenance_order_id WHERE eq.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') ORDER BY 3, 4, 1
```

## spend_plan_vs_actual.json

- **Purpose:** Planned vs actual spend by month, material type and plant (shutdown-driven split out)
- **Grain:** plant x type x month x shutdown_driven
- **Rows:** 162
- **Fields:** `rows[]` {month, plant_id, material_type, shutdown_driven Y/N, plan_value_inr, actual_po_value_inr, actual_gr_value_inr, variance_inr (= plan - actual PO as stored in Neon), source_rows, variance_pct}; `monthly_totals[]` (Y+N combined); `largest_monthly_variances[]`.
- **Source:** Neon via Context Flow sync
- **Context Flow sync:** `inv-spend-20261208-1426` (sync id `779f516e-04f0-4d58-b661-a8ac6fef350f`, asset `6b17c3d8ea482f3b9ef01e62`), finished 2026-12-08T08:46:16.219Z
- **Exact SQL:**

```sql
SELECT b.calendar_month AS month, b.plant_id, b.material_type, b.shutdown_driven, SUM(b.plan_value_inr) AS plan_value_inr, SUM(b.actual_po_value_inr) AS actual_po_value_inr, SUM(b.actual_gr_value_inr) AS actual_gr_value_inr, SUM(b.variance_inr) AS variance_inr, COUNT(*) AS source_rows FROM public.business_plan_vs_actual b WHERE b.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND b.material_type IN ('ZSPR','ZSPN') GROUP BY 1,2,3,4 ORDER BY 2,3,1,4
```

## data_gaps.json

- **Purpose:** Questions Neon cannot fully answer and why
- **Grain:** gap
- **Rows:** 10
- **Fields:** `gaps[]` {id, question, status, detail, file}.
- **Source:** built by scripts/build_data.py from the files above and the reconciliation queries

## reconciliation.json

- **Purpose:** Reconciliation of published totals against Neon
- **Grain:** check
- **Rows:** 22
- **Fields:** `checks[]` {check, key, published, neon, match}.
- **Source:** built by scripts/build_data.py from the files above and the reconciliation queries

## Caveats

- KPI rows are labelled SIMULATED_BASELINE in Neon; turnover, days of cover, stock-outs and slow/non/obsolete values are null before 2022-12.
- Slow, non-moving and obsolete stock is empty in Neon (every line ACTIVE, moved on the snapshot date). See `data_gaps.json` G1.
- Reorder suggested quantities come from Neon's recommendation where one exists, otherwise are calculated and labelled; urgency is a rule defined in the file.
- Shutdown 2026 events are PLANNED and have no consumption history yet.
- Spend is in INR only; Neon has no planned quantity.
- Anything Neon cannot answer is listed in `data_gaps.json`.


# Forecast and accuracy files (Context Flow experiment 6b17c910f31ac42cc5affdf3, fast preset)

Model: WeightedEnsemble (equals the Naive baseline under the fast preset; RMSE 13.647904). One series per plant and material
(`material_id|plant_id`, 100 series), target = daily net consumption (movement 261 less 262), material type carried as a
covariate (no material group). Known future covariates: `shutdown_day` (planned shutdown calendar) and
`planned_maintenance_qty` (maintenance-order requirements). History 2022-01-01..2025-12-31; forecast 2026-01-01..2026-12-31.
Scripts: `scripts/build_forecast.py`, `scripts/finish_forecast_meta.py`. Raw inputs are the Context Flow downloads (not committed).

## forecast_daily_<plant>.json  (2 files, 18250 series-days each)
- **Purpose:** the forecast of the future, day by day with a range.
- **Grain:** series (material) x day. `series[i].mean|low|high[j]` is `start_date + j` days; low/high = 0.1/0.9 quantile (80% band), quantity in the material's base UoM, 1 decimal.
- **Also:** `shutdown_flags[j]` (1 on a planned shutdown day, per plant) and `planned_maintenance_qty[j]` (sum over the plant's materials) so planned events can be drawn on their dates.
- **Series fields:** material_id, material_type, mean, low, high. 50 series per plant x 365 days.

## forecast_totals.json  (321 rows)
- **Grain:** `level` (series | plant_type | plant | all) x `horizon_months` (3, 6, 12). Windows start 2026-01-01 and end 2026-03-31 / 06-30 / 12-31.
- **Fields:** forecast_total (sum of the daily mean), range_low, range_high, shutdown_days_in_window.
- **Range:** NOT a sum of quantiles. It applies the 10th/90th percentile of the series-level backtest error on the same horizon (same plant and material type) to each series total and adds the series up. It shows how far past totals were off, not a statistical interval.

## accuracy_daily_<plant>.json  (2 files) - BACKTEST
- Context Flow trained without 2025 and predicted all 365 days of 2025 (the last 365 days of history). `series[i].actual|predicted|low|high[j]` is `start_date + j` days. Not a forecast.

## accuracy_totals.json  (321 rows) - BACKTEST
- Same levels and horizons as forecast_totals, window 2025-01-01..2025-03-31 / 06-30 / 12-31. Fields: actual, predicted (sum of point forecast), error (= predicted - actual, negative = under-forecast), pct_error (% of actual).

## accuracy_shutdown.json  (12 rows) - BACKTEST
- Plant x material type (and ALL) x day_type (shutdown | normal) over 2025 series-days. Fields: days, actual, predicted, wape_pct (sum|error| / sum actual), bias_pct, mae, rmse, interval_coverage_pct.

## accuracy_by_material.json  (100 rows) - BACKTEST
- Plant x material over 2025. wape_pct, bias_pct, mae, rmse, interval_coverage_pct, wape_shutdown_pct, wape_normal_pct, rank (1 = best), rating: good < 4% WAPE, fair 4-7%, poor >= 7%.

## forecast_meta.json
- Experiment id, model, leaderboard, training window, covariates, known covariates, quantiles, assets, caveats.

## SQL
Training set (`queries/forecast_train.sql`, asset 6b17c8ddea482f3b9ef01e66, grain series x day, 146,100 rows):

```sql
WITH mv AS (SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE movement_type IN (261, 262)), series AS (SELECT DISTINCT mv.plant_id, mv.material_id, dm.material_type FROM mv JOIN public.dim_material dm ON dm.material_id = mv.material_id WHERE mv.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN')), shut AS (SELECT DISTINCT se.plant_id, generate_series(se.planned_start_date, se.planned_end_date, INTERVAL '1 day')::date AS d FROM public.dim_shutdown_event se WHERE se.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02')), maint AS (SELECT eq.plant_id, fr.material_id, mo.requirement_date AS d, SUM(fr.required_qty) AS q FROM public.fact_maintenance_requirement fr JOIN public.dim_maintenance_order mo ON mo.maintenance_order_id = fr.maintenance_order_id JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id WHERE eq.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') GROUP BY 1, 2, 3), daily AS (SELECT plant_id, material_id, posting_date, SUM(CASE WHEN movement_type = 261 THEN quantity ELSE -quantity END) AS q FROM mv GROUP BY 1, 2, 3), days AS (SELECT generate_series(DATE '2022-01-01', DATE '2025-12-31', INTERVAL '1 day')::date AS d) SELECT s.material_id || '|' || s.plant_id AS series_id, to_char(days.d, 'YYYY-MM-DD') AS ds, COALESCE(daily.q, 0) AS net_consumption, s.material_type AS material_type, CASE WHEN shut.d IS NULL THEN 0 ELSE 1 END AS shutdown_day, COALESCE(maint.q, 0) AS planned_maintenance_qty FROM series s CROSS JOIN days LEFT JOIN daily ON daily.plant_id = s.plant_id AND daily.material_id = s.material_id AND daily.posting_date = days.d LEFT JOIN shut ON shut.plant_id = s.plant_id AND shut.d = days.d LEFT JOIN maint ON maint.plant_id = s.plant_id AND maint.material_id = s.material_id AND maint.d = days.d ORDER BY s.plant_id, s.material_id, days.d
```

Future known covariates (`queries/forecast_future.sql`, asset 6b17c90dea482f3b9ef01e67, series x day for 2026, 36,500 rows):

```sql
WITH mv AS (SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_001 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_002 WHERE movement_type IN (261, 262) UNION ALL SELECT plant_id, material_id, posting_date, movement_type, quantity FROM public.fact_material_movement_part_003 WHERE movement_type IN (261, 262)), series AS (SELECT DISTINCT mv.plant_id, mv.material_id, dm.material_type FROM mv JOIN public.dim_material dm ON dm.material_id = mv.material_id WHERE mv.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') AND dm.material_type IN ('ZSPR','ZSPN')), shut AS (SELECT DISTINCT se.plant_id, generate_series(se.planned_start_date, se.planned_end_date, INTERVAL '1 day')::date AS d FROM public.dim_shutdown_event se WHERE se.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02')), maint AS (SELECT eq.plant_id, fr.material_id, mo.requirement_date AS d, SUM(fr.required_qty) AS q FROM public.fact_maintenance_requirement fr JOIN public.dim_maintenance_order mo ON mo.maintenance_order_id = fr.maintenance_order_id JOIN public.dim_equipment eq ON eq.equipment_id = mo.equipment_id WHERE eq.plant_id IN ('HZL_DEMO_01','HZL_DEMO_02') GROUP BY 1, 2, 3), daily AS (SELECT plant_id, material_id, posting_date, SUM(CASE WHEN movement_type = 261 THEN quantity ELSE -quantity END) AS q FROM mv GROUP BY 1, 2, 3), days AS (SELECT generate_series(DATE '2026-01-01', DATE '2026-12-31', INTERVAL '1 day')::date AS d) SELECT s.material_id || '|' || s.plant_id AS series_id, to_char(days.d, 'YYYY-MM-DD') AS ds, CASE WHEN shut.d IS NULL THEN 0 ELSE 1 END AS shutdown_day, COALESCE(maint.q, 0) AS planned_maintenance_qty FROM series s CROSS JOIN days LEFT JOIN shut ON shut.plant_id = s.plant_id AND shut.d = days.d LEFT JOIN maint ON maint.plant_id = s.plant_id AND maint.material_id = s.material_id AND maint.d = days.d ORDER BY s.plant_id, s.material_id, days.d
```

## Forecast caveats
- Backtest is not a forecast: accuracy_* files are 2025 held-out history.
- The model under-forecasts in the 2025 backtest (bias -5.1% overall, Plant 1 about -6 to -7%, Plant 2 about -3%).
- Feature importance for the covariates is reported as 0 by Context Flow; planned shutdowns still show in the forecast (about 10% of normal level on shutdown days).
- Forecast starts right after the data cut-off (2025-12-31), not at today's date.
- Maintenance requirements are only those already created in Neon for 2026.
- Data is simulated (SIMULATED_BASELINE).
