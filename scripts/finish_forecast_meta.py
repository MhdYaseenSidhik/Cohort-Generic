#!/usr/bin/env python3
"""Write forecast_meta.json, extend manifest.json and SCHEMA.md for the forecast files. Run after build_forecast.py."""
import json, datetime

D = "public/data"
out = json.load(open("/tmp/fc_out.json"))
sizes, rows = out["sizes"], out["rows"]
now = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
train_sql = open(f"{D}/queries/forecast_train.sql").read().strip()
future_sql = open(f"{D}/queries/forecast_future.sql").read().strip()

meta = {
    "generatedAt": now,
    "experiment_id": "6b17c910f31ac42cc5affdf3",
    "experiment_name": "inv-consumption-fast-20261208-1443",
    "engine": "onprem (AutoGluon time series)", "preset": "fast", "status": "succeeded",
    "best_model": "WeightedEnsemble", "primary_metric": {"name": "RMSE", "value": 13.647904, "on": "validation: last 365 days, log1p-transformed target as reported by Context Flow"},
    "leaderboard": [
        {"model": "WeightedEnsemble", "rmse": 13.647904}, {"model": "Naive", "rmse": 13.647904},
        {"model": "ETS", "rmse": 24.263615}, {"model": "SeasonalNaive", "rmse": 27.704853},
        {"model": "DirectTabular", "rmse": 33.309499}, {"model": "RecursiveTabular", "rmse": 93510.710637}],
    "model_note": "The winning WeightedEnsemble scores the same RMSE as the Naive baseline: with the fast preset the ensemble is effectively the Naive model. Context Flow reports zero feature importance for material_type, shutdown_day and planned_maintenance_qty, yet the forecast does drop on planned shutdown days (see forecast_daily and accuracy_shutdown).",
    "target": "net_consumption (movement 261 issues less 262 reversals, base UoM per day)",
    "series": 100, "series_key": "material_id|plant_id", "plants": ["HZL_DEMO_01", "HZL_DEMO_02"], "material_types": ["ZSPR", "ZSPN"],
    "material_attribute": "material_type (covariate, constant per series). material group is not used.",
    "training_window": {"start": "2022-01-01", "end": "2025-12-31", "days": 1461, "rows": 146100,
                         "validation_split": "chronological_last_horizon: the last 365 days (2025-01-01..2025-12-31) are held out for validation/backtest"},
    "prediction_length_days": 365, "forecast_window": {"start": "2026-01-01", "end": "2026-12-31"},
    "covariates": ["material_type", "shutdown_day", "planned_maintenance_qty"],
    "known_covariates": ["shutdown_day", "planned_maintenance_qty"],
    "known_covariates_note": "Values for 2026-01-01..2026-12-31 were supplied from Neon (planned shutdown calendar and maintenance-order requirements) via the future-values asset, so planned events sit on their dates. Maintenance requirements are only known for orders already created; they thin out later in the year.",
    "target_transform": "log1p", "quantiles": [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
    "daily_range": "low = 0.1 quantile, high = 0.9 quantile (80% band)",
    "backtest_overall": {"mape": 0.051493, "wape": 0.052243, "rmse": 23.011296, "mae": 18.804371, "bias": -18.332257, "interval_coverage": 0.993041, "source": "Context Flow diagnostics for the 365-day hold-out"},
    "assets": {"training_set": {"asset_id": "6b17c8ddea482f3b9ef01e66", "name": "fcst-fast-train-20261208-1437", "rows": 146100},
               "future_values": {"asset_id": "6b17c90dea482f3b9ef01e67", "name": "fcst-fast-future-20261208-1442", "rows": 36500},
               "forecast": {"asset_id": "6b17c9cbf31ac42cc5affdfb", "name": "inv-consumption-fast-20261208-1443-v1-forecast.csv", "rows": 36500},
               "backtest": {"source": "/api/v1/automl/experiments/6b17c910f31ac42cc5affdf3/forecast-evaluation", "rows": 36500}},
    "caveats": [
        "Data is simulated (Neon KPI scenario label SIMULATED_BASELINE).",
        "The forecast window 2026-01-01..2026-12-31 starts right after the last history day (2025-12-31); it is a forecast from the data cut-off, not from today's date.",
        "Backtest figures describe 2025 as held out; the model is under-forecasting (negative bias) in both plants, more so in Plant 1.",
        "Totals ranges are backtest-calibrated, not model quantile sums (quantiles are never summed).",
        "Shutdown backtest days are 2025 events only; the four 2026 shutdowns have no actuals yet."],
}
json.dump(meta, open(f"{D}/forecast_meta.json", "w"), indent=1)

new = [
    ("forecast_daily_HZL_DEMO_01.json", "Daily point forecast with 80% range, Plant 1, next 365 days", "series (material) x day, plant HZL_DEMO_01"),
    ("forecast_daily_HZL_DEMO_02.json", "Daily point forecast with 80% range, Plant 2, next 365 days", "series (material) x day, plant HZL_DEMO_02"),
    ("forecast_totals.json", "3/6/12-month forecast totals with range by plant, material type, material and overall", "level x horizon"),
    ("accuracy_daily_HZL_DEMO_01.json", "BACKTEST day by day (actual vs predicted, 2025), Plant 1", "series x day"),
    ("accuracy_daily_HZL_DEMO_02.json", "BACKTEST day by day (actual vs predicted, 2025), Plant 2", "series x day"),
    ("accuracy_totals.json", "BACKTEST of 3/6/12-month totals (first months of 2025)", "level x horizon"),
    ("accuracy_shutdown.json", "BACKTEST shutdown days vs normal days by plant and material type", "plant x type x day type"),
    ("accuracy_by_material.json", "BACKTEST per material: well and poorly forecast", "plant x material"),
    ("forecast_meta.json", "Experiment id, model, training window, covariates", "single document"),
]
m = json.load(open(f"{D}/manifest.json"))
m["files"] = [f for f in m["files"] if f["file"] not in {n for n, _, _ in new}]
import os
for n, purpose, grain in new:
    path = f"{D}/{n}"
    m["files"].append({"file": n, "rows": rows.get(n, 1), "purpose": purpose, "grain": grain, "bytes": os.path.getsize(path),
                       "source": "Context Flow experiment 6b17c910f31ac42cc5affdf3 (fast preset) on Neon training set",
                       "extracted_at": now, "experiment_id": "6b17c910f31ac42cc5affdf3",
                       "query_file": "queries/forecast_train.sql" if "future" not in n else "queries/forecast_future.sql"})
m["generatedAt"] = now
m["forecast"] = {"experiment_id": "6b17c910f31ac42cc5affdf3", "model": "WeightedEnsemble", "preset": "fast",
                 "forecast_start": "2026-01-01", "forecast_end": "2026-12-31", "history_end": "2025-12-31"}
json.dump(m, open(f"{D}/manifest.json", "w"), indent=1)

schema = f"""

# Forecast and accuracy files (Context Flow experiment 6b17c910f31ac42cc5affdf3, fast preset)

Model: WeightedEnsemble (equals the Naive baseline under the fast preset; RMSE 13.647904). One series per plant and material
(`material_id|plant_id`, 100 series), target = daily net consumption (movement 261 less 262), material type carried as a
covariate (no material group). Known future covariates: `shutdown_day` (planned shutdown calendar) and
`planned_maintenance_qty` (maintenance-order requirements). History 2022-01-01..2025-12-31; forecast 2026-01-01..2026-12-31.
Scripts: `scripts/build_forecast.py`, `scripts/finish_forecast_meta.py`. Raw inputs are the Context Flow downloads (not committed).

## forecast_daily_<plant>.json  (2 files, {rows['forecast_daily_HZL_DEMO_01.json']} series-days each)
- **Purpose:** the forecast of the future, day by day with a range.
- **Grain:** series (material) x day. `series[i].mean|low|high[j]` is `start_date + j` days; low/high = 0.1/0.9 quantile (80% band), quantity in the material's base UoM, 1 decimal.
- **Also:** `shutdown_flags[j]` (1 on a planned shutdown day, per plant) and `planned_maintenance_qty[j]` (sum over the plant's materials) so planned events can be drawn on their dates.
- **Series fields:** material_id, material_type, mean, low, high. 50 series per plant x 365 days.

## forecast_totals.json  ({rows['forecast_totals.json']} rows)
- **Grain:** `level` (series | plant_type | plant | all) x `horizon_months` (3, 6, 12). Windows start 2026-01-01 and end 2026-03-31 / 06-30 / 12-31.
- **Fields:** forecast_total (sum of the daily mean), range_low, range_high, shutdown_days_in_window.
- **Range:** NOT a sum of quantiles. It applies the 10th/90th percentile of the series-level backtest error on the same horizon (same plant and material type) to each series total and adds the series up. It shows how far past totals were off, not a statistical interval.

## accuracy_daily_<plant>.json  (2 files) - BACKTEST
- Context Flow trained without 2025 and predicted all 365 days of 2025 (the last 365 days of history). `series[i].actual|predicted|low|high[j]` is `start_date + j` days. Not a forecast.

## accuracy_totals.json  ({rows['accuracy_totals.json']} rows) - BACKTEST
- Same levels and horizons as forecast_totals, window 2025-01-01..2025-03-31 / 06-30 / 12-31. Fields: actual, predicted (sum of point forecast), error (= predicted - actual, negative = under-forecast), pct_error (% of actual).

## accuracy_shutdown.json  ({rows['accuracy_shutdown.json']} rows) - BACKTEST
- Plant x material type (and ALL) x day_type (shutdown | normal) over 2025 series-days. Fields: days, actual, predicted, wape_pct (sum|error| / sum actual), bias_pct, mae, rmse, interval_coverage_pct.

## accuracy_by_material.json  ({rows['accuracy_by_material.json']} rows) - BACKTEST
- Plant x material over 2025. wape_pct, bias_pct, mae, rmse, interval_coverage_pct, wape_shutdown_pct, wape_normal_pct, rank (1 = best), rating: good < 4% WAPE, fair 4-7%, poor >= 7%.

## forecast_meta.json
- Experiment id, model, leaderboard, training window, covariates, known covariates, quantiles, assets, caveats.

## SQL
Training set (`queries/forecast_train.sql`, asset 6b17c8ddea482f3b9ef01e66, grain series x day, 146,100 rows):

```sql
{train_sql}
```

Future known covariates (`queries/forecast_future.sql`, asset 6b17c90dea482f3b9ef01e67, series x day for 2026, 36,500 rows):

```sql
{future_sql}
```

## Forecast caveats
- Backtest is not a forecast: accuracy_* files are 2025 held-out history.
- The model under-forecasts in the 2025 backtest (bias -5.1% overall, Plant 1 about -6 to -7%, Plant 2 about -3%).
- Feature importance for the covariates is reported as 0 by Context Flow; planned shutdowns still show in the forecast (about 10% of normal level on shutdown days).
- Forecast starts right after the data cut-off (2025-12-31), not at today's date.
- Maintenance requirements are known only for orders already created in Neon.
- Data is simulated (SIMULATED_BASELINE).
"""
with open(f"{D}/SCHEMA.md", "a") as f:
    f.write(schema)
print("ok", len(m["files"]))
