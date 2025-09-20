# Fly Estimation

Fruit Fly Estimation Algorithm Utility for Terrarium Ecosystem

---

## Overview

This project provides a framework for estimating fruit fly adult population counts based on sparse or noisy historical data. The model accounts for feed/removal events, environmental conditions, and the fly life cycle to reconstruct or predict daily population sizes. It is designed for experimental cultures where measurements are taken irregularly and environmental conditions vary.

---

## Data Sources

* **Historical data**: stored under
  `/12-historical_cultures/melanogaster`
  `/12-historical_cultures/hydei`

* **Context files**: structured as JSON with metadata, such as:

  * Title (e.g., `"1_Melanogaster_2025_2_2"`)
  * Species (e.g., `"MELANOGASTER"`)
  * Start date
  * Duration (in days)
  * Event list: daily entries with population counts, feeding events, and flags for estimated vs. observed values

* **Results**: model output files are written to
  `/11-current_cultures/`

---

## Algorithm Summary

The estimation method works in three main stages:

### 1. Historical Data Normalization

* **Input**: raw counts of adult flies at irregular intervals, along with feeding (removal) logs.
* **Interpolation**: missing daily values are reconstructed using either:

  * **Linear interpolation** (steady daily changes) or
  * **Multiplicative interpolation** (exponential daily changes).
* **Outlier handling**: optional filtering of data points that deviate strongly from interpolated trends.

### 2. Conversion to Ideal Baseline

* Each historical observation is adjusted to estimate an **ideal adult population**, removing the effects of limiting conditions.
* Environmental effects are expressed as **scalars** in the range 0–1:

  * Cleanliness / contamination
  * Crowding / density
  * Substrate dryness / humidity
  * Temperature
  * Food availability
  * Handling stress or chemical exposure
* Ideal population at day *t* is estimated as:

  ```
  Ideal(t) = Observed(t) ÷ CombinedScalar(t)
  ```

### 3. Current Projection

* Compute the **daily multiplier** from the ideal baseline:

  ```
  r_t = Ideal(t+1) ÷ Ideal(t)
  ```
* Apply multiplier to current population:

  ```
  CurrentIdeal(t+1) = CurrentIdeal(t) × r_t
  ```
* Apply current environmental scalars:

  ```
  CurrentPredicted(t+1) = CurrentIdeal(t+1) × EnvScalar(t+1)
  ```
* Feeding events are:

  * Already incorporated into the historical ideal series.
  * Directly reflected in observed current populations, so they are **not added back again**.

---

## Handling Feeding Events

* Each feeding record indicates that at least that number of adults were present at the time.
* For reconstructing the **ideal baseline**, fed adults are added back only if they could still be alive (within the adult lifespan window).
* For current counts, feeding is already reflected in observed population and requires no adjustment.

---

## Key Assumptions

* Adults have a finite lifespan (e.g., \~14 days).
* Reproduction follows the cycle: Adult → Egg → Larva → Pupa → Adult.
* In overlapping generations, counts of adults represent the net outcome of survival, emergence, and removal.
* Scalars approximate environmental limitations and are applied multiplicatively or additively depending on calibration.

---

## Example Workflow

1. **Start** with raw historical data in `/12-historical_cultures/melanogaster` or `/12-historical_cultures/hydei`.

   ```
   Day | Pop | Fed
   0   | 3000| 0
   10  | ?   | 200
   15  | ?   | 200
   23  | ?   | 200
   26  | ?   | 75
   27  | 0   | 0
   ```

2. **Interpolate** missing populations between measurement days.

3. **Normalize** to an ideal baseline by dividing out scalars (cleanliness, crowding, etc.).

4. **Derive daily multipliers** from the ideal baseline.

5. **Apply multipliers** to current observed populations.

6. **Adjust with current environment scalars** to produce predicted next-day values.

---

## Limitations

* Sparse measurements and irregular feeding events introduce uncertainty.
* Population bounds are more reliable than exact point estimates when data are limited.
* Scalars require calibration against controlled experiments to represent biological effects accurately.
